import { Module } from '@nestjs/common';
import { PaymentWebhookController } from './payment-webhook.controller';
import { PaymentWebhookService } from './services/payment-webhook.service';

// Unprefixed, mirroring WhatsappWebhookModule: a provider calls the literal URL registered in its dashboard, so this
// must not sit behind a RouterModule prefix.
@Module({
  controllers: [PaymentWebhookController],
  providers: [PaymentWebhookService],
})
export class PaymentWebhookModule {}
