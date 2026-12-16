import { ProviderAccountsDomainModule } from '@domain/provider-accounts/provider-accounts.module';
import { ProvidersDomainModule } from '@domain/providers/providers.module';
import { WebhookEventsDomainModule } from '@domain/webhook-events/webhook-events.module';
import { Module } from '@nestjs/common';
import { OrgShipmentsModule } from '@/modules/organization/shipments/shipments.module';
import { WebhooksService } from './root/services/webhooks.service';
import { WebhooksConsumer } from './root/webhooks.consumer';

@Module({
  imports: [ProviderAccountsDomainModule, ProvidersDomainModule, WebhookEventsDomainModule, OrgShipmentsModule],
  providers: [WebhooksService, WebhooksConsumer],
})
export class InternalWebhooksModule {}
