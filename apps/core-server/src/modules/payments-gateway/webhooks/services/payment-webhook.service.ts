import { PaymentGatewayConfigDomainService } from '@domain/payment-gateway-config/services/payment-gateway-config.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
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

export const PAYMENT_WEBHOOK_ENTITY = 'payment-webhook';
export const PAYMENT_WEBHOOK_RECEIVED = 'received';

@Injectable()
export class PaymentWebhookService {
  private readonly logger = new Logger(PaymentWebhookService.name);

  constructor(
    private readonly db: PrimaryDatabaseService,
    private readonly configService: PaymentGatewayConfigDomainService,
    private readonly publisher: JetStreamPublisher,
  ) {}

  // Resolves the config the URL names under its organization and puts the signed body on the event stream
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

    const target = await this.db.runWithRlsContext({ orgId }, () => this.configService.findWebhookTarget(configId));
    if (!target || target.gatewayCode !== gatewayCode) {
      this.logger.warn(`[payment-webhook] no ${gatewayCode} config ${configId} in org ${orgId} — ignoring`);
      throw new NotFoundException('Payment gateway config not found.');
    }

    // Leaves a failed publish uncaught, so the provider gets a non-2xx and delivers again
    await this.publisher.publish<PaymentWebhookReceived>({
      orgId,
      entity: PAYMENT_WEBHOOK_ENTITY,
      action: PAYMENT_WEBHOOK_RECEIVED,
      data: { configId, gatewayCode, rawBody, headers: flattenHeaders(request.headers) },
    });
    this.logger.log(`[payment-webhook] queued — org ${orgId} config=${configId}`);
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
