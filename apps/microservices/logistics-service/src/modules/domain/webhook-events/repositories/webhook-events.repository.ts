import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, max } from '@vritti/api-sdk/drizzle-orm';
import { type NewWebhookEvent, type WebhookEvent, WebhookEventStatusValues, webhookEvents } from '@/db/schema';

@Injectable()
export class WebhookEventsDomainRepository extends PrimaryBaseRepository<typeof webhookEvents> {
  constructor(database: PrimaryDatabaseService) {
    super(database, webhookEvents);
  }

  // Inserts the event unless the organization already holds one with the same (provider, dedupe key). One
  // statement, so two concurrent deliveries cannot both pass a check and then race on the constraint.
  async insertIfNew(data: NewWebhookEvent): Promise<WebhookEvent | undefined> {
    const [row] = (await this.db
      .insert(webhookEvents)
      .values(data)
      .onConflictDoNothing({
        target: [webhookEvents.organizationId, webhookEvents.providerCode, webhookEvents.dedupeKey],
      })
      .returning()) as WebhookEvent[];
    return row;
  }

  // Finds the stored copy of a delivery; RLS scopes it to the request's organization
  async findByDedupeKey(providerCode: string, dedupeKey: string): Promise<WebhookEvent | undefined> {
    return this.model.findFirst({
      where: { providerCode, dedupeKey },
    });
  }

  // The updates that moved parcels with these tracking numbers, oldest first: what a shipment's history is read from
  async findProcessedByAwbNumbers(awbNumbers: string[]): Promise<WebhookEvent[]> {
    if (awbNumbers.length === 0) return [];
    return (await this.db
      .select()
      .from(webhookEvents)
      .where(
        and(inArray(webhookEvents.awbNumber, awbNumbers), eq(webhookEvents.status, WebhookEventStatusValues.PROCESSED)),
      )
      .orderBy(asc(webhookEvents.receivedAt))) as WebhookEvent[];
  }

  // Reads when each account last received an update for each of these tracking numbers, whatever became of it
  async findLastReceivedByAwbNumbers(
    awbNumbers: string[],
  ): Promise<{ accountId: string; awbNumber: string | null; receivedAt: Date | null }[]> {
    if (awbNumbers.length === 0) return [];
    return this.db
      .select({
        accountId: webhookEvents.accountId,
        awbNumber: webhookEvents.awbNumber,
        receivedAt: max(webhookEvents.receivedAt),
      })
      .from(webhookEvents)
      .where(inArray(webhookEvents.awbNumber, awbNumbers))
      .groupBy(webhookEvents.accountId, webhookEvents.awbNumber);
  }

  async markProcessed(id: string): Promise<WebhookEvent> {
    return this.update(id, { status: WebhookEventStatusValues.PROCESSED, processedAt: new Date(), error: null });
  }

  async markIgnored(id: string, reason: string): Promise<WebhookEvent> {
    return this.update(id, { status: WebhookEventStatusValues.IGNORED, processedAt: new Date(), error: reason });
  }

  async markFailed(id: string, error: string): Promise<WebhookEvent> {
    return this.update(id, { status: WebhookEventStatusValues.FAILED, processedAt: new Date(), error });
  }
}
