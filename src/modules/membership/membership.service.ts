import { Injectable } from '@nestjs/common';
import prisma from '../../common/prisma';
import { verifyNFTOwnership, getMembershipDetails, NetworkType } from '../../common/blockchain';
import { MembershipTier, Network } from '@prisma/client';

@Injectable()
export class MembershipService {
  async checkMembership(walletAddress: string, contractAddress: string, network: NetworkType) {
    const ownership = await verifyNFTOwnership(walletAddress, contractAddress, network);

    if (!ownership.owns) {
      return { hasAccess: false, memberships: [] };
    }

    const memberships = [];
    for (const tokenId of ownership.tokenIds) {
      const details = await getMembershipDetails(tokenId, contractAddress, network);
      memberships.push(details);
    }

    return {
      hasAccess: ownership.hasValidMembership ?? false,
      tier: ownership.tier,
      memberships,
    };
  }

  async syncMembership(
    userId: string,
    tokenId: number,
    contractAddress: string,
    network: NetworkType,
  ) {
    const details = await getMembershipDetails(tokenId, contractAddress, network);
    const tierMap: Record<string, MembershipTier> = {
      BASIC: MembershipTier.BASIC,
      PREMIUM: MembershipTier.PREMIUM,
      VIP: MembershipTier.VIP,
    };

    const networkMap: Record<NetworkType, Network> = {
      ethereum: Network.ETHEREUM,
      polygon: Network.POLYGON,
    };

    return prisma.membership.upsert({
      where: {
        tokenId_contractAddr_network: {
          tokenId,
          contractAddr: contractAddress,
          network: networkMap[network],
        },
      },
      update: {
        tier: tierMap[details.tier] || MembershipTier.BASIC,
        isActive: details.isActive,
        expiresAt: details.expiresAt,
      },
      create: {
        userId,
        tokenId,
        contractAddr: contractAddress,
        network: networkMap[network],
        tier: tierMap[details.tier] || MembershipTier.BASIC,
        isActive: details.isActive,
        expiresAt: details.expiresAt,
        mintedAt: details.mintedAt,
      },
    });
  }

  async getUserMemberships(userId: string) {
    return prisma.membership.findMany({
      where: { userId, isActive: true },
      orderBy: { expiresAt: 'desc' },
    });
  }

  async revokeMembership(tokenId: number, contractAddress: string, network: Network) {
    return prisma.membership.updateMany({
      where: { tokenId, contractAddr: contractAddress, network },
      data: { isActive: false, revokedAt: new Date() },
    });
  }

  async handleTransfer(
    tokenId: number,
    fromAddress: string,
    toAddress: string,
    contractAddress: string,
    network: Network,
    txHash: string,
    blockNumber: number,
  ) {
    // Log the transfer event
    await prisma.transferEvent.create({
      data: {
        tokenId,
        contractAddr: contractAddress,
        fromAddress: fromAddress.toLowerCase(),
        toAddress: toAddress.toLowerCase(),
        txHash,
        blockNumber,
        network,
      },
    });

    // Revoke from old owner
    await prisma.membership.updateMany({
      where: {
        tokenId,
        contractAddr: contractAddress,
        network,
        user: { walletAddress: fromAddress.toLowerCase() },
      },
      data: { isActive: false, revokedAt: new Date() },
    });

    // Grant to new owner
    const newOwner = await prisma.user.findUnique({
      where: { walletAddress: toAddress.toLowerCase() },
    });

    if (newOwner) {
      const networkType = network.toLowerCase() as NetworkType;
      await this.syncMembership(newOwner.id, tokenId, contractAddress, networkType);
    }
  }
}
