import { LogisticsProviderAccountDomainService } from '@domain/logistics-provider-account/services/logistics-provider-account.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { JetStreamPublisher } from '@vritti/api-sdk/jetstream';
import type { FastifyRequest } from 'fastify';

export interface LogisticsWebhookIngestResult {
  accepted: boolean;
}

// What logistics-service consumes: org.<orgId>.core.logistics-webhook.received
const WEBHOOK_ENTITY = 'logistics-webhook';
const WEBHOOK_RECEIVED = 'received';

@Injectable()
export class LogisticsWebhookService {
  private readonly logger = new Logger(LogisticsWebhookService.name);

  constructor(
    private readonly db: PrimaryDatabaseService,
    private readonly accountService: LogisticsProviderAccountDomainService,
    private readonly publisher: JetStreamPublisher,
  ) {}

  // Resolves the account the URL's code names under its organization, records that an update reached it, and puts
  // the body on the event stream for logistics-service to keep and act on. The provider is answered once the stream
  // has it on disk, so an update is not lost while logistics-service is down or failing: the stream redelivers it
  async ingest(
    request: FastifyRequest,
    orgId: string,
    providerCode: string,
    webhookCode: string,
  ): Promise<LogisticsWebhookIngestResult> {
    const rawBody = request.rawBody as string | undefined;
    // The body names a customer's parcel and is never logged
    this.logger.log(
      `[logistics-webhook] POST received — org=${orgId} provider=${providerCode} bytes=${rawBody?.length ?? 0}`,
    );

    if (!rawBody) throw new BadRequestException('Webhook body is required.');

    const target = await this.db.runWithRlsContext({ orgId }, () =>
      this.accountService.findWebhookTarget(providerCode, webhookCode),
    );
    if (!target) {
      this.logger.warn(`[logistics-webhook] no ${providerCode} account for the code in org ${orgId} — ignoring`);
      throw new NotFoundException('Logistics provider account not found.');
    }

    // The call reaching the account's URL is what this records, whatever becomes of the update it carries. Never
    // fails the delivery: a missed stamp is caught by the next webhook
    await this.db
      .runWithRlsContext({ orgId }, () => this.accountService.markWebhookReceived(target.id))
      .catch((error: unknown) =>
        this.logger.warn(
          `[logistics-webhook] could not stamp account ${target.id}: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );

    // Not caught: when the stream could not take the update, that has to reach the provider as a non-2xx so one that
    // redelivers does
    await this.publisher.publish({
      orgId,
      entity: WEBHOOK_ENTITY,
      action: WEBHOOK_RECEIVED,
      data: { accountId: target.id, providerCode, rawBody, headers: flattenHeaders(request.headers) },
    });
    this.logger.log(`[logistics-webhook] queued for logistics-service — org ${orgId} account=${target.id}`);
    return { accepted: true };
  }
}

// Lower-cases header names and joins repeated values, dropping anything that arrived without one
function flattenHeaders(headers: FastifyRequest['headers']): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined) continue;
    out[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value;
  }
  return out;
}
