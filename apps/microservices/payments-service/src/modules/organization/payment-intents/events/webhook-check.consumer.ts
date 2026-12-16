import type { PaymentEventDto } from '@domain/payment-events/dto/entity/payment-event.dto';
import { Injectable, Logger } from '@nestjs/common';
import { Consume, DeliverPolicy, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { PaymentIntentsRefundsService } from '../refunds/services/payment-intents-refunds.service';
import { errorStatus, isDefinitiveRejection } from './payment-rejection';

export const GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE = 'vritti.webhook-check';

@Injectable()
export class WebhookCheckConsumer {
  private readonly logger = new Logger(WebhookCheckConsumer.name);

  constructor(private readonly refunds: PaymentIntentsRefundsService) {}

  // Refunds a verification payment once it has succeeded; a refusal for good is logged and acked, anything else retried
  @Consume({
    service: 'payments',
    entity: 'payment-intent',
    action: 'succeeded',
    durable: 'payments--WebhookCheckConsumer_succeeded',
    deliverPolicy: DeliverPolicy.All,
    maxDeliver: 200,
  })
  async succeeded(message: MessageEnvelope<PaymentEventDto>): Promise<void> {
    const reference = message.data.payload.reference as { type?: string } | undefined;
    if (reference?.type !== GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE) return;

    const paymentIntentId = message.data.intentId;
    this.logger.log(`Refunding verification payment ${paymentIntentId}`);
    try {
      await this.refunds.refund({ paymentIntentId });
    } catch (error: unknown) {
      if (!isDefinitiveRejection(error)) throw error;
      this.logger.error(
        `Refund of verification payment ${paymentIntentId} in org ${message.orgId} was rejected for good (${errorStatus(error)}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
