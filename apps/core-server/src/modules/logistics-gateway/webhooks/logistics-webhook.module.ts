import { Module } from '@nestjs/common';
import { LogisticsWebhookController } from './logistics-webhook.controller';
import { LogisticsWebhookService } from './services/logistics-webhook.service';

// Unprefixed, mirroring PaymentWebhookModule: a provider calls the literal URL registered in its portal, so this must
// not sit behind a RouterModule prefix.
@Module({
  controllers: [LogisticsWebhookController],
  providers: [LogisticsWebhookService],
})
export class LogisticsWebhookModule {}
