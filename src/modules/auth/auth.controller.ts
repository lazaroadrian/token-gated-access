import { Controller, Post, Get, Body, Headers, HttpException, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('nonce')
  async getNonce(@Headers('x-wallet-address') walletAddress: string) {
    if (!walletAddress) {
      throw new HttpException('x-wallet-address header required', HttpStatus.BAD_REQUEST);
    }
    const nonce = await this.authService.getNonce(walletAddress);
    return { nonce };
  }

  @Post('verify')
  async verify(@Body() body: { message: string; signature: string }) {
    if (!body.message || !body.signature) {
      throw new HttpException('message and signature required', HttpStatus.BAD_REQUEST);
    }

    try {
      const result = await this.authService.verifySignature(body.message, body.signature);
      return { data: result };
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Verification failed';
      throw new HttpException(msg, HttpStatus.UNAUTHORIZED);
    }
  }

  @Get('me')
  async me(@Headers('authorization') authHeader: string) {
    const token = authHeader?.replace('Bearer ', '');
    if (!token) {
      throw new HttpException('Authorization required', HttpStatus.UNAUTHORIZED);
    }

    try {
      const user = await this.authService.verifyToken(token);
      return { data: user };
    } catch {
      throw new HttpException('Invalid or expired token', HttpStatus.UNAUTHORIZED);
    }
  }

  @Post('logout')
  async logout(@Headers('authorization') authHeader: string) {
    const token = authHeader?.replace('Bearer ', '');
    if (token) {
      await this.authService.logout(token);
    }
    return { message: 'Logged out' };
  }
}
