import { Controller, Get, Post, Param, Query, Headers, HttpException, HttpStatus } from '@nestjs/common';
import { MembershipService } from './membership.service';
import { AuthService } from '../auth/auth.service';
import { NetworkType } from '../../common/blockchain';

@Controller('membership')
export class MembershipController {
  constructor(
    private readonly membershipService: MembershipService,
    private readonly authService: AuthService,
  ) {}

  @Get('check/:walletAddress')
  async checkMembership(
    @Param('walletAddress') walletAddress: string,
    @Query('contract') contractAddress: string,
    @Query('network') network: string,
  ) {
    const contractAddr = contractAddress || process.env.MEMBERSHIP_NFT_ADDRESS || '';
    const net = (network?.toLowerCase() || 'ethereum') as NetworkType;

    const result = await this.membershipService.checkMembership(walletAddress, contractAddr, net);
    return { data: result };
  }

  @Get('mine')
  async getMyMemberships(@Headers('authorization') authHeader: string) {
    const token = authHeader?.replace('Bearer ', '');
    if (!token) throw new HttpException('Auth required', HttpStatus.UNAUTHORIZED);

    const user = await this.authService.verifyToken(token);
    const memberships = await this.membershipService.getUserMemberships(user.userId);
    return { data: memberships };
  }

  @Post('sync/:tokenId')
  async syncMembership(
    @Headers('authorization') authHeader: string,
    @Param('tokenId') tokenId: string,
    @Query('contract') contractAddress: string,
    @Query('network') network: string,
  ) {
    const token = authHeader?.replace('Bearer ', '');
    if (!token) throw new HttpException('Auth required', HttpStatus.UNAUTHORIZED);

    const user = await this.authService.verifyToken(token);
    const contractAddr = contractAddress || process.env.MEMBERSHIP_NFT_ADDRESS || '';
    const net = (network?.toLowerCase() || 'ethereum') as NetworkType;

    const membership = await this.membershipService.syncMembership(
      user.userId,
      parseInt(tokenId, 10),
      contractAddr,
      net,
    );

    return { data: membership };
  }
}
