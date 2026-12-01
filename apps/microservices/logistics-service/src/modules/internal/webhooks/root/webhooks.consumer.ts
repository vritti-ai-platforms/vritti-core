import { Injectable, Logger } from '@nestjs/common';
import { Consume, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { WebhooksService } from './services/webhooks.service';

// What core puts on the stream for each update a provider posted, once it has matched the URL's code to an account
interface WebhookReceived {
  accountId: string;
  providerCode: string;
  rawBody: string;
  headers: Record<string, string>;
}

// Takes provider updates off the event stream. Core answers the provider as soon as the stream holds the update, so
// this is what makes sure it is acted on: a message whose handling throws is delivered again, and one that keeps
// failing ends in the terminated stream rather than disappearing. The organization comes off the envelope, which
// the module turns into the RLS context before the handler runs
@Injectable()
export class WebhooksConsumer {
  private readonly logger = new Logger(WebhooksConsumer.name);

  constructor(private readonly service: WebhooksService) {}

  @Consume({ service: 'core', entity: 'logistics-webhook', action: 'received' })
  async received(message: MessageEnvelope<WebhookReceived>, context: MessageContext): Promise<void> {
    const { accountId, providerCode, rawBody, headers } = message.data;
    this.logger.log(
      `webhook received — provider: ${providerCode}, account: ${accountId}, delivery: ${context.deliveryCount}`,
    );
    await this.service.ingest({ organizationId: message.orgId, accountId, providerCode, rawBody, headers });
  }
}
