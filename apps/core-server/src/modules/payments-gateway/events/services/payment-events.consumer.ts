import { WebhookDeliveryDomainService } from '@domain/app-webhook/services/webhook-delivery.service';
import { Injectable, Logger } from '@nestjs/common';
import { Consume, DeliverPolicy, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import type { PaymentEventResponseDto } from '../../intents/dto/response/payment-event-response.dto';

@Injectable()
export class PaymentEventsConsumer {
  private readonly logger = new Logger(PaymentEventsConsumer.name);

  constructor(private readonly deliveries: WebhookDeliveryDomainService) {}

  // Queues a payment intent event for the paying app's webhook, once per endpoint and event
  @Consume({
    service: 'payments',
    entity: 'payment-intent',
    durable: 'core--PaymentEventsConsumer_received',
    deliverPolicy: DeliverPolicy.All,
    maxDeliver: 200,
  })
  async received(message: MessageEnvelope<PaymentEventResponseDto>, context: MessageContext): Promise<void> {
    const { id, type, intentId, payload } = message.data;
    this.logger.log(
      `[payment-event] ${type} — org=${message.orgId} intent=${intentId} event=${id} delivery=${context.deliveryCount}`,
    );
    if (!payload.appId) return;
    await this.deliveries.enqueueEvent(message.orgId, payload.appId, { id, type, payload: { ...payload } });
  }
}
