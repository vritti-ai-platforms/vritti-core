import { Injectable, Logger } from '@nestjs/common';
import { Consume, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { type ReceivedWebhook, WebhooksService } from './services/webhooks.service';

// Takes provider updates off the event stream. Core answers the provider as soon as the stream holds the update, so
// this is what makes sure it is acted on: a message whose handling throws is delivered again, and one that keeps
// failing ends in the terminated stream rather than disappearing. The organization comes off the envelope, which
// the module turns into the RLS context before the handler runs
@Injectable()
export class WebhooksConsumer {
  private readonly logger = new Logger(WebhooksConsumer.name);

  constructor(private readonly service: WebhooksService) {}

  // Matches the update to its account by the webhook code and acts on it; an unknown code is acked without action
  @Consume({ service: 'core', entity: 'logistics-webhook', action: 'received' })
  async received(message: MessageEnvelope<ReceivedWebhook>, context: MessageContext): Promise<void> {
    // The webhook code is the URL's secret and is never logged
    this.logger.log(`webhook received — provider: ${message.data.providerCode}, delivery: ${context.deliveryCount}`);
    await this.service.receive(message.orgId, message.data);
  }
}
