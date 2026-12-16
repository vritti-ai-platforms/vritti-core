import { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import { GatewayRegistry } from '@domain/gateways/gateway-registry';
import type { NormalizedWebhookEvent } from '@domain/gateways/gateway-transport';
import type { PaymentEventDto } from '@domain/payment-events/dto/entity/payment-event.dto';
import type { WebhookIngestResultDto } from '@domain/webhook-events/dto/entity/webhook-ingest-result.dto';
import { WebhookEventsDomainService } from '@domain/webhook-events/services/webhook-events.service';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ServiceUnavailableException, UnauthorizedException } from '@vritti/api-sdk/exceptions';
import { type WebhookEventStatus, WebhookEventStatusValues } from '@/db/schema';
import { PaymentIntentsRefundsService } from '@/modules/organization/payment-intents/refunds/services/payment-intents-refunds.service';
import { PaymentIntentsRootService } from '@/modules/organization/payment-intents/root/services/payment-intents-root.service';

export interface ReceivedWebhook {
  configId: string;
  gatewayCode: string;
  rawBody: string;
  headers: Record<string, string>;
}

export interface IngestWebhookInput extends ReceivedWebhook {
  organizationId: string;
  webhookSecret: string | null;
}

// A stored event in one of these states has not been acted on to completion, so a redelivery acts on it again
const RETRYABLE: readonly WebhookEventStatus[] = [WebhookEventStatusValues.RECEIVED, WebhookEventStatusValues.FAILED];

// Composes what a webhook touches — the gateway transport that verifies and parses it, the event store that
// remembers it, and the payment intent it advances. Domain modules never import each other, so the handshake is
// orchestrated here rather than inside any of them.
@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly registry: GatewayRegistry,
    private readonly eventsService: WebhookEventsDomainService,
    private readonly intents: PaymentIntentsRootService,
    private readonly refunds: PaymentIntentsRefundsService,
    private readonly configs: GatewayConfigsDomainService,
  ) {}

  // Authenticates a webhook off the stream with its config's secret and acts on it; an unknown config or a refused signature is dropped
  async receive(orgId: string, webhook: ReceivedWebhook): Promise<void> {
    const { configId, gatewayCode } = webhook;
    const target = await this.configs.findWebhookTarget(configId);
    if (!target || target.gatewayCode !== gatewayCode) {
      this.logger.warn(`No ${gatewayCode} config ${configId} in org ${orgId} — webhook dropped`);
      return;
    }

    try {
      await this.ingest({ ...webhook, organizationId: orgId, webhookSecret: target.webhookSecret });
    } catch (error: unknown) {
      if (!(error instanceof HttpException) || error.getStatus() !== HttpStatus.UNAUTHORIZED) throw error;
      this.logger.error(`Signature refused for ${gatewayCode} config ${configId} in org ${orgId} — webhook dropped`);
      return;
    }

    // Stamp the config only now, since an answer means the signature matched its secret
    await this.configs
      .markWebhookReceived(configId)
      .catch((error: unknown) =>
        this.logger.warn(
          `Could not stamp config ${configId}: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );
  }

  // Verifies the signature with the config's secret, records the events it carries, then acts on the newly stored ones
  async ingest(dto: IngestWebhookInput): Promise<WebhookIngestResultDto> {
    const transport = this.registry.resolve(dto.gatewayCode);

    if (!dto.webhookSecret) {
      throw new UnauthorizedException({
        label: 'Invalid Webhook Signature',
        detail: 'This gateway has no webhook secret configured, so the signature could not be verified.',
      });
    }
    if (!transport.verifyWebhook(dto.webhookSecret, dto.rawBody, dto.headers)) {
      throw new UnauthorizedException({
        label: 'Invalid Webhook Signature',
        detail: 'The signature on this webhook does not match the configured secret.',
      });
    }

    const events = transport.parseWebhook(dto.rawBody, dto.headers);
    this.logger.log(`Verified ${dto.gatewayCode} webhook for config ${dto.configId} — ${events.length} event(s)`);

    const recorded = await this.eventsService.record({
      organizationId: dto.organizationId,
      configId: dto.configId,
      gatewayCode: dto.gatewayCode,
      rawBody: dto.rawBody,
      events: events.map((event) => ({
        dedupeKey: event.dedupeKey,
        providerEventId: event.providerEventId,
        eventType: event.eventType,
        payload: event.raw,
      })),
    });

    // A first delivery is acted on, and so is a redelivery of one never finished (still RECEIVED, or FAILED);
    // one already processed or ignored is not acted on twice
    const paymentEvents: PaymentEventDto[] = [];
    for (const [index, entry] of recorded.entries()) {
      if (entry.inserted || RETRYABLE.includes(entry.status)) {
        paymentEvents.push(...(await this.handle(entry.id, events[index])));
      }
    }

    return {
      accepted: true,
      duplicate: recorded.some((entry) => !entry.inserted),
      eventIds: recorded.map((entry) => entry.id),
      paymentEvents,
    };
  }

  // Acts on one stored event, recording a failure on it and throwing so the stream hands the webhook over again
  private async handle(eventId: string, event: NormalizedWebhookEvent): Promise<PaymentEventDto[]> {
    try {
      // A refund event also carries the payment it refunds; the refund is what moves the intent
      if (event.refund) {
        const result = await this.refunds.applyRefund(event.refund);
        if (result) {
          await this.eventsService.markProcessed(eventId);
          return result.events;
        }
        await this.eventsService.markIgnored(eventId, 'No payment intent opened by this platform owns this refund.');
        return [];
      }

      if (event.payment) {
        const result = await this.intents.applyWebhookPayment(event);
        if (result) {
          await this.eventsService.markProcessed(eventId);
          return result.events;
        }
        await this.eventsService.markIgnored(eventId, 'No payment intent opened by this platform owns this order.');
        return [];
      }

      await this.eventsService.markIgnored(eventId, 'This event type carries nothing to act on.');
      return [];
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Webhook event could not be applied.';
      this.logger.error(`Event ${eventId} (${event.eventType}) failed: ${message}`);
      try {
        await this.eventsService.markFailed(eventId, message);
      } catch (markError) {
        // The event stays RECEIVED, which a redelivery retries just the same
        const reason = markError instanceof Error ? markError.message : 'unknown error';
        this.logger.error(`Event ${eventId} could not be marked failed: ${reason}`);
      }
      throw new ServiceUnavailableException({
        label: 'Webhook Processing Failed',
        detail: 'The webhook event could not be applied right now. It will be tried again.',
      });
    }
  }
}
