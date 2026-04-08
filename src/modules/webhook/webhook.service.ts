import { Injectable, Logger } from '@nestjs/common';
import { listenForTransfers, NetworkType } from '../../common/blockchain';
import { MembershipService } from '../membership/membership.service';
import { Network } from '@prisma/client';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);
  private stopFunctions: (() => void)[] = [];

  constructor(private readonly membershipService: MembershipService) {}

  startListening() {
    const contractAddress = process.env.MEMBERSHIP_NFT_ADDRESS;
    if (!contractAddress) {
      this.logger.warn('No MEMBERSHIP_NFT_ADDRESS set, skipping transfer listener');
      return;
    }

    const networks: { type: NetworkType; prisma: Network }[] = [
      { type: 'ethereum', prisma: Network.ETHEREUM },
      { type: 'polygon', prisma: Network.POLYGON },
    ];

    for (const network of networks) {
      try {
        const stop = listenForTransfers(
          contractAddress,
          network.type,
          async (from, to, tokenId, txHash, blockNumber) => {
            this.logger.log(
              `Transfer detected: token #${tokenId} from ${from} to ${to} on ${network.type}`,
            );

            try {
              await this.membershipService.handleTransfer(
                tokenId,
                from,
                to,
                contractAddress,
                network.prisma,
                txHash,
                blockNumber,
              );
              this.logger.log(`Membership updated for transfer #${tokenId}`);
            } catch (error) {
              this.logger.error(`Failed to handle transfer #${tokenId}:`, error);
            }
          },
        );

        this.stopFunctions.push(stop);
        this.logger.log(`Listening for transfers on ${network.type}`);
      } catch (error) {
        this.logger.warn(`Could not start listener for ${network.type}:`, error);
      }
    }
  }

  stopListening() {
    for (const stop of this.stopFunctions) {
      stop();
    }
    this.stopFunctions = [];
    this.logger.log('All transfer listeners stopped');
  }
}
