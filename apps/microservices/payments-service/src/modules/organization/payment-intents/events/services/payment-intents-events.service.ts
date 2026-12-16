import { PaymentEventDto } from '@domain/payment-events/dto/entity/payment-event.dto';
import { PaymentEventsDomainRepository } from '@domain/payment-events/repositories/payment-events.repository';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { JETSTREAM_CONNECTION, type JetStreamConnection, JetStreamPublisher } from '@vritti/api-sdk/jetstream';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PaymentEvent, PaymentEventType, PaymentIntent } from '@/db/schema';

const PAYMENT_INTENT_ENTITY = 'payment-intent';

@Injectable()
export class PaymentIntentsEventsService {
  private readonly logger = new Logger(PaymentIntentsEventsService.name);

  constructor(
    private readonly events: PaymentEventsDomainRepository,
    private readonly publisher: JetStreamPublisher,
    @Inject(JETSTREAM_CONNECTION) private readonly connection: JetStreamConnection | null,
  ) {}

  // Writes one outbox event in whatever transaction the caller holds, so a state change and its event commit together
  async record(
    intent: PaymentIntent,
    type: PaymentEventType,
    extra: Record<string, unknown> = {},
  ): Promise<PaymentEventDto> {
    const amount = CurrencyAmountDto.from(intent.amount, intent.currency);
    const row = await this.events.create({
      organizationId: intent.organizationId,
      intentId: intent.id,
      type,
      payload: {
        paymentIntentId: intent.id,
        appId: intent.appId,
        partyId: intent.partyId,
        legalEntityId: intent.legalEntityId,
        siteId: intent.siteId,
        configId: intent.configId,
        reference: { type: intent.referenceType, id: intent.referenceId },
        amount: { currency: amount.currency, value: amount.value },
        method: intent.method,
        providerPaymentId: intent.providerPaymentId,
        paidAt: intent.succeededAt?.toISOString() ?? null,
        failure: intent.failureCode ? { code: intent.failureCode, message: intent.failureMessage } : null,
        metadata: intent.metadata,
        ...extra,
      },
    });
    return PaymentEventDto.from(row);
  }

  // Publishes events a committed state change just wrote; a failure is logged and left for the relay job
  async publish(events: PaymentEventDto[]): Promise<void> {
    if (events.length === 0) return;
    try {
      const rows = await this.events.findPendingByIds(events.map((event) => event.id));
      for (const row of rows) await this.publishOne(row);
    } catch (error: unknown) {
      this.logger.warn(
        `Publishing ${events.length} payment event(s) failed, left for the relay: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Publishes the organization's unpublished events oldest first, one at a time, and answers how many went out
  async publishPending(limit: number): Promise<number> {
    const rows = await this.events.findPending(limit);
    for (const row of rows) await this.publishOne(row);
    return rows.length;
  }

  // Marks events published and answers how many it marked
  async ack(ids: string[]): Promise<number> {
    return this.events.ack(ids, new Date());
  }

  // Puts one event on the stream under its own id and marks it ACKED only once the stream has acknowledged it
  private async publishOne(row: PaymentEvent): Promise<void> {
    if (!this.connection) throw new Error('JetStream is not connected, so the event was not published.');
    await this.publisher.publish<PaymentEventDto>({
      orgId: row.organizationId,
      entity: PAYMENT_INTENT_ENTITY,
      action: row.type.replace('payment_intent.', '').replaceAll('_', '-'),
      id: row.id,
      occurredAt: row.createdAt,
      data: PaymentEventDto.from(row),
    });
    await this.ack([row.id]);
  }
}
