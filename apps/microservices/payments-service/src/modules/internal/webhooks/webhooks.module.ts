import { GatewayConfigsDomainModule } from '@domain/gateway-configs/gateway-configs.module';
import { GatewaysDomainModule } from '@domain/gateways/gateways.module';
import { WebhookEventsDomainModule } from '@domain/webhook-events/webhook-events.module';
import { Module } from '@nestjs/common';
import { OrgPaymentIntentsModule } from '@/modules/organization/payment-intents/payment-intents.module';
import { WebhooksService } from './root/services/webhooks.service';
import { WebhooksConsumer } from './root/webhooks.consumer';

@Module({
  imports: [GatewaysDomainModule, GatewayConfigsDomainModule, WebhookEventsDomainModule, OrgPaymentIntentsModule],
  providers: [WebhooksService, WebhooksConsumer],
})
export class InternalWebhooksModule {}
