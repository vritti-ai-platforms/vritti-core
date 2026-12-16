import { Injectable, Logger } from '@nestjs/common';
import { Consume, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { type ReceivedWebhook, WebhooksService } from './services/webhooks.service';

@Injectable()
export class WebhooksConsumer {
  private readonly logger = new Logger(WebhooksConsumer.name);

  constructor(private readonly service: WebhooksService) {}

  // Authenticates a gateway webhook core put on the stream and applies it; a throw has the stream deliver it again
  @Consume({
    service: 'core',
    entity: 'payment-webhook',
    action: 'received',
    durable: 'payments--WebhooksConsumer_received',
  })
  async received(message: MessageEnvelope<ReceivedWebhook>, context: MessageContext): Promise<void> {
    this.logger.log(
      `webhook received — gateway: ${message.data.gatewayCode}, config: ${message.data.configId}, delivery: ${context.deliveryCount}`,
    );
    await this.service.receive(message.orgId, message.data);
  }
}
