import { Module, OnModuleInit } from '@nestjs/common';
import { WebhookService } from './webhook.service';
import { MembershipModule } from '../membership/membership.module';

@Module({
  imports: [MembershipModule],
  providers: [WebhookService],
})
export class WebhookModule implements OnModuleInit {
  constructor(private readonly webhookService: WebhookService) {}

  onModuleInit() {
    this.webhookService.startListening();
  }
}
