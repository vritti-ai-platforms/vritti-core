import { GatewayConfigsDomainModule } from '@domain/gateway-configs/gateway-configs.module';
import { Module } from '@nestjs/common';
import { InternalGatewaysModule } from '@/modules/internal/gateways/gateways.module';
import { OrgPaymentIntentsModule } from '../payment-intents/payment-intents.module';
import { GatewayConfigsPlatformController } from './platform/gateway-configs-platform.controller';
import { GatewayConfigsPlatformService } from './platform/services/gateway-configs-platform.service';
import { GatewayConfigsRootController } from './root/gateway-configs-root.controller';
import { GatewayConfigsRootService } from './root/services/gateway-configs-root.service';
import { GatewayConfigsWebhookCheckController } from './webhook-check/gateway-configs-webhook-check.controller';
import { GatewayConfigsWebhookCheckService } from './webhook-check/services/gateway-configs-webhook-check.service';

@Module({
  imports: [GatewayConfigsDomainModule, InternalGatewaysModule, OrgPaymentIntentsModule],
  controllers: [GatewayConfigsRootController, GatewayConfigsPlatformController, GatewayConfigsWebhookCheckController],
  providers: [
    // Root
    GatewayConfigsRootService,
    // Platform
    GatewayConfigsPlatformService,
    // Webhook check
    GatewayConfigsWebhookCheckService,
  ],
})
export class OrgGatewayConfigsModule {}
