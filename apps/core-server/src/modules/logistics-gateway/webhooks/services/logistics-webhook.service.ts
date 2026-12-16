import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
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

  constructor(private readonly publisher: JetStreamPublisher) {}

  // Queues a provider update for logistics-service, answering once the event stream has it on disk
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

    // Not caught: an update the stream could not take reaches the provider as a non-2xx, so one that redelivers does
    await this.publisher.publish({
      orgId,
      entity: WEBHOOK_ENTITY,
      action: WEBHOOK_RECEIVED,
      data: { providerCode, webhookCode, rawBody, headers: flattenHeaders(request.headers) },
    });
    this.logger.log(`[logistics-webhook] queued for logistics-service — org=${orgId} provider=${providerCode}`);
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
