import { Injectable, Logger } from '@nestjs/common';
import { Consume, DeliverPolicy, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import type { PaymentEventDto } from '@/common/clients/payments.types';
import { CheckoutPaymentsService } from './services/checkout-payments.service';

@Injectable()
export class CheckoutPaymentConsumer {
  private readonly logger = new Logger(CheckoutPaymentConsumer.name);

  constructor(private readonly service: CheckoutPaymentsService) {}

  // Settles the checkout a captured payment paid; a failure is thrown, and the stream delivers the event again
  @Consume({
    service: 'payments',
    entity: 'payment-intent',
    action: 'succeeded',
    durable: 'commerce--CheckoutPaymentConsumer_succeeded',
    deliverPolicy: DeliverPolicy.All,
    maxDeliver: 200,
  })
  async succeeded(message: MessageEnvelope<PaymentEventDto>, context: MessageContext): Promise<void> {
    this.logger.log(`payment-intent.succeeded — intent: ${message.data.intentId}, delivery: ${context.deliveryCount}`);
    await this.service.settle(message.orgId, message.data);
  }
}
