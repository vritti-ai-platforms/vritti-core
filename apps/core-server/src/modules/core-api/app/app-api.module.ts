import { AppWebhookDomainModule } from '@domain/app-webhook/app-webhook.module';
import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '@/modules/commerce-gateway/commerce-gateway-services.module';
import { AppDomainModule } from '@/modules/domain/app/app.module';
import { AppController } from './controllers/app.controller';
import { AppWebhookController } from './controllers/app-webhook.controller';
import { AppService } from './services/app-api.service';
import { AppWebhookService } from './services/app-webhook.service';

@Module({
  imports: [AppDomainModule, AppWebhookDomainModule, CommerceGatewayServicesModule],
  controllers: [AppController, AppWebhookController],
  providers: [AppService, AppWebhookService],
})
export class AppApiModule {}
