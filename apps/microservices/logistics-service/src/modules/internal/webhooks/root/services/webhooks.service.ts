import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import type { ProviderShipmentUpdate } from '@domain/providers/provider-transport';
import { fingerprint, parseJsonObject } from '@domain/providers/webhook-payload';
import type { WebhookIngestResultDto } from '@domain/webhook-events/dto/entity/webhook-ingest-result.dto';
import type { IngestWebhookDto } from '@domain/webhook-events/dto/request/ingest-webhook.dto';
import { WebhookEventsDomainService } from '@domain/webhook-events/services/webhook-events.service';
import { Injectable, Logger } from '@nestjs/common';
import { ServiceUnavailableException } from '@vritti/api-sdk/exceptions';
import { type WebhookEventStatus, WebhookEventStatusValues } from '@/db/schema';
import { ShipmentTrackingService } from '@/modules/organization/shipments/tracking/services/shipment-tracking.service';

export interface ReceivedWebhook {
  providerCode: string;
  webhookCode?: string;
  accountId?: string;
  rawBody: string;
  headers: Record<string, string>;
}

// A stored event in one of these states has not been acted on to completion, so a redelivery acts on it again
const RETRYABLE: readonly WebhookEventStatus[] = [WebhookEventStatusValues.RECEIVED, WebhookEventStatusValues.FAILED];

// The event type a delivery is stored under when the provider's format does not explain its body
const UNREADABLE_EVENT_TYPE = 'unreadable';

// Composes what a webhook touches — the provider transport that reads it, the event store that remembers it, and
// the shipment it moves. Domain modules never import each other, so the handshake is orchestrated here rather than
// inside any of them.
@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly registry: ProviderRegistry,
    private readonly accounts: ProviderAccountsDomainService,
    private readonly eventsService: WebhookEventsDomainService,
    private readonly tracking: ShipmentTrackingService,
  ) {}

  // Matches a delivery to the account its webhook code names, then ingests it; a code naming no account is dropped
  async receive(organizationId: string, delivery: ReceivedWebhook): Promise<WebhookIngestResultDto | null> {
    const accountId = await this.resolveAccount(delivery);
    if (!accountId) {
      // Acks the message instead of throwing, so the stream never redelivers an update no account will take
      this.logger.warn(`No ${delivery.providerCode} account matches the webhook in org ${organizationId} — dropped`);
      return null;
    }
    return this.ingest({
      organizationId,
      accountId,
      providerCode: delivery.providerCode,
      rawBody: delivery.rawBody,
      headers: delivery.headers,
    });
  }

  // Finds the account a delivery is for and stamps its arrival on it; null when the code names none
  private async resolveAccount(delivery: ReceivedWebhook): Promise<string | null> {
    // Takes the account off a message core matched and stamped itself, before it stopped resolving webhook codes
    if (delivery.accountId) return delivery.accountId;
    if (!delivery.webhookCode) return null;

    const target = await this.accounts.findWebhookTarget(delivery.providerCode, delivery.webhookCode);
    if (!target) return null;
    // Stamps the arrival without failing the delivery; a missed stamp is caught by the next webhook
    await this.accounts.markWebhookReceived(target.id).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Could not stamp the webhook's arrival on account ${target.id}: ${reason}`);
    });
    return target.id;
  }

  // Reads the updates the delivery carries, records each one, then acts on the newly stored ones. These providers
  // do not sign what they send: the account was matched by the code its URL ends with. A body the provider's format
  // does not explain is still kept, as one unreadable event, so nothing a provider sent is lost
  private async ingest(dto: IngestWebhookDto): Promise<WebhookIngestResultDto> {
    const transport = this.registry.resolve(dto.providerCode);
    const updates = transport.parseWebhook(dto.rawBody, dto.headers);
    this.logger.log(`${dto.providerCode} webhook for account ${dto.accountId} — ${updates.length} update(s)`);

    if (updates.length === 0) return this.keepUnreadable(dto);

    const recorded = await this.eventsService.record({
      organizationId: dto.organizationId,
      accountId: dto.accountId,
      providerCode: dto.providerCode,
      rawBody: dto.rawBody,
      events: updates.map((update) => ({
        dedupeKey: update.dedupeKey,
        eventType: update.providerStatus,
        awbNumber: update.awbNumber,
        payload: update.raw,
      })),
    });

    // A first delivery is acted on, and so is a redelivery of one never finished (still RECEIVED, or FAILED);
    // one already processed or ignored is not acted on twice
    for (const [index, entry] of recorded.entries()) {
      if (entry.inserted || RETRYABLE.includes(entry.status)) {
        await this.handle(entry.id, dto.accountId, updates[index], !entry.inserted);
      }
    }

    return {
      accepted: true,
      duplicate: recorded.some((entry) => !entry.inserted),
      eventIds: recorded.map((entry) => entry.id),
    };
  }

  // Stores a delivery that could not be read and marks it ignored. Each one is its own event: with nothing read
  // from it, there is no telling a repeat from another update
  private async keepUnreadable(dto: IngestWebhookDto): Promise<WebhookIngestResultDto> {
    const [entry] = await this.eventsService.record({
      organizationId: dto.organizationId,
      accountId: dto.accountId,
      providerCode: dto.providerCode,
      rawBody: dto.rawBody,
      events: [
        {
          dedupeKey: `${UNREADABLE_EVENT_TYPE}:${fingerprint(dto.rawBody)}:${Date.now()}`,
          eventType: UNREADABLE_EVENT_TYPE,
          awbNumber: null,
          payload: parseJsonObject(dto.rawBody) ?? { raw: dto.rawBody },
        },
      ],
    });
    await this.eventsService.markIgnored(
      entry.id,
      'The update names no tracking number and status that could be read.',
    );
    this.logger.warn(
      `${dto.providerCode} webhook for account ${dto.accountId} could not be read — kept as ${entry.id}`,
    );
    return { accepted: true, duplicate: false, eventIds: [entry.id] };
  }

  // Acts on one stored event. A failure is recorded on the event and then thrown, so the stream delivers the
  // message again; the redelivery finds the event FAILED and it is acted on again
  private async handle(
    eventId: string,
    accountId: string,
    update: ProviderShipmentUpdate,
    retry: boolean,
  ): Promise<void> {
    try {
      const applied = await this.tracking.applyUpdate(accountId, update, { retry });
      if (applied?.ignoredReason) {
        await this.eventsService.markIgnored(eventId, applied.ignoredReason);
        return;
      }
      if (applied) {
        await this.eventsService.markProcessed(eventId);
        return;
      }
      await this.eventsService.markIgnored(
        eventId,
        'No shipment booked by this platform carries this tracking number.',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Webhook event could not be applied.';
      this.logger.error(`Event ${eventId} (${update.providerStatus}) failed: ${message}`);
      try {
        await this.eventsService.markFailed(eventId, message);
      } catch (markError) {
        // The event stays RECEIVED, which a redelivery retries just the same
        const reason = markError instanceof Error ? markError.message : 'unknown error';
        this.logger.error(`Event ${eventId} could not be marked failed: ${reason}`);
      }
      throw new ServiceUnavailableException({
        label: 'Webhook Processing Failed',
        detail: 'The webhook event could not be applied right now. Send it again.',
      });
    }
  }
}
