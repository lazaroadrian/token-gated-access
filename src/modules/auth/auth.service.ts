import { Injectable } from '@nestjs/common';
import { SiweMessage } from 'siwe';
import * as jwt from 'jsonwebtoken';
import prisma from '../../common/prisma';
import { verifyNFTOwnership } from '../../common/blockchain';
import { v4 as uuidv4 } from 'uuid';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const JWT_EXPIRATION = process.env.JWT_EXPIRATION || '7d';
const NFT_CONTRACT = process.env.MEMBERSHIP_NFT_ADDRESS || '';

@Injectable()
export class AuthService {
  async getNonce(walletAddress: string): Promise<string> {
    const address = walletAddress.toLowerCase();

    let user = await prisma.user.findUnique({ where: { walletAddress: address } });
    if (!user) {
      user = await prisma.user.create({ data: { walletAddress: address } });
    } else {
      user = await prisma.user.update({
        where: { walletAddress: address },
        data: { nonce: uuidv4() },
      });
    }

    return user.nonce;
  }

  async verifySignature(message: string, signature: string): Promise<{
    token: string;
    walletAddress: string;
    membership: { owns: boolean; tier?: number; hasValidMembership?: boolean };
  }> {
    const siweMessage = new SiweMessage(message);
    const { data } = await siweMessage.verify({ signature });

    const address = data.address.toLowerCase();
    const user = await prisma.user.findUnique({ where: { walletAddress: address } });

    if (!user) throw new Error('User not found — request nonce first');
    if (user.nonce !== data.nonce) throw new Error('Invalid nonce');

    // Rotate nonce
    await prisma.user.update({
      where: { walletAddress: address },
      data: { nonce: uuidv4() },
    });

    // Check NFT ownership
    const membership = NFT_CONTRACT
      ? await verifyNFTOwnership(address, NFT_CONTRACT, 'ethereum')
      : { owns: false, tokenIds: [], tier: undefined, hasValidMembership: false };

    // Generate JWT
    const token = jwt.sign(
      {
        sub: user.id,
        wallet: address,
        hasMembership: membership.owns,
        tier: membership.tier,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRATION },
    );

    // Save session
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await prisma.session.create({
      data: { userId: user.id, token, expiresAt },
    });

    return { token, walletAddress: address, membership };
  }

  async verifyToken(token: string): Promise<{
    userId: string;
    wallet: string;
    hasMembership: boolean;
    tier?: number;
  }> {
    const payload = jwt.verify(token, JWT_SECRET) as {
      sub: string;
      wallet: string;
      hasMembership: boolean;
      tier?: number;
    };

    const session = await prisma.session.findUnique({ where: { token } });
    if (!session || session.expiresAt < new Date()) {
      throw new Error('Session expired');
    }

    return {
      userId: payload.sub,
      wallet: payload.wallet,
      hasMembership: payload.hasMembership,
      tier: payload.tier,
    };
  }

  async logout(token: string): Promise<void> {
    await prisma.session.deleteMany({ where: { token } });
  }
}
