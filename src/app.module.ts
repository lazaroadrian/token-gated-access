import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { MembershipModule } from './modules/membership/membership.module';
import { ContentModule } from './modules/content/content.module';
import { WebhookModule } from './modules/webhook/webhook.module';

@Module({
  imports: [AuthModule, MembershipModule, ContentModule, WebhookModule],
})
export class AppModule {}
