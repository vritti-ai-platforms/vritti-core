import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { JetStreamPublisher } from '@vritti/api-sdk/jetstream';
import type { FastifyRequest } from 'fastify';

export interface PaymentWebhookIngestResult {
  accepted: boolean;
}

export interface PaymentWebhookReceived {
  configId: string;
  gatewayCode: string;
  rawBody: string;
  headers: Record<string, string>;
}

const PAYMENT_WEBHOOK_ENTITY = 'payment-webhook';
const PAYMENT_WEBHOOK_RECEIVED = 'received';

@Injectable()
export class PaymentWebhookService {
  private readonly logger = new Logger(PaymentWebhookService.name);

  constructor(private readonly publisher: JetStreamPublisher) {}

  // Queues a gateway's signed body for payments-service, answering once the event stream has it on disk
  async ingest(
    request: FastifyRequest,
    orgId: string,
    gatewayCode: string,
    configId: string,
  ): Promise<PaymentWebhookIngestResult> {
    const rawBody = request.rawBody as string | undefined;
    // Logs the size alone, since the body is what the provider signed over
    this.logger.log(
      `[payment-webhook] POST received — org=${orgId} gateway=${gatewayCode} config=${configId} bytes=${rawBody?.length ?? 0}`,
    );

    if (!rawBody) throw new BadRequestException('Webhook body is required.');

    // Leaves a failed publish uncaught, so the provider gets a non-2xx and delivers again
    await this.publisher.publish<PaymentWebhookReceived>({
      orgId,
      entity: PAYMENT_WEBHOOK_ENTITY,
      action: PAYMENT_WEBHOOK_RECEIVED,
      data: { configId, gatewayCode, rawBody, headers: flattenHeaders(request.headers) },
    });
    this.logger.log(`[payment-webhook] queued for payments-service — org=${orgId} config=${configId}`);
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
