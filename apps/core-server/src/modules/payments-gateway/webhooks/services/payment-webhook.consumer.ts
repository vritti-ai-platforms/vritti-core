import { PaymentGatewayConfigDomainService } from '@domain/payment-gateway-config/services/payment-gateway-config.service';
import { Injectable, Logger } from '@nestjs/common';
import { Consume, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';
import { errorStatus } from '../../events/payment-rejection';
import { PaymentEventDispatcherService } from '../../events/services/payment-event-dispatcher.service';
import type { PaymentEventResponseDto } from '../../intents/dto/response/payment-event-response.dto';
import {
  PAYMENT_WEBHOOK_ENTITY,
  PAYMENT_WEBHOOK_RECEIVED,
  type PaymentWebhookReceived,
} from './payment-webhook.service';

interface PaymentsIngestResponse {
  accepted: boolean;
  duplicate: boolean;
  eventIds: string[];
  paymentEvents?: PaymentEventResponseDto[];
}

const SIGNATURE_REFUSED = 401;

@Injectable()
export class PaymentWebhookConsumer {
  private readonly logger = new Logger(PaymentWebhookConsumer.name);

  constructor(
    private readonly configService: PaymentGatewayConfigDomainService,
    private readonly nats: ScopedNatsClientService,
    private readonly dispatcher: PaymentEventDispatcherService,
  ) {}

  // Hands a stored webhook to payments-service with the config's secret, then settles what it reported
  @Consume({ service: 'core', entity: PAYMENT_WEBHOOK_ENTITY, action: PAYMENT_WEBHOOK_RECEIVED })
  async received(message: MessageEnvelope<PaymentWebhookReceived>, context: MessageContext): Promise<void> {
    const { configId, gatewayCode, rawBody, headers } = message.data;
    const orgId = message.orgId;
    this.logger.log(
      `[payment-webhook] handling — org=${orgId} gateway=${gatewayCode} config=${configId} delivery=${context.deliveryCount}`,
    );

    const target = await this.configService.findWebhookTarget(configId);
    if (!target || target.gatewayCode !== gatewayCode) {
      this.logger.warn(`[payment-webhook] no ${gatewayCode} config ${configId} in org ${orgId} — dropped`);
      return;
    }

    const answer = await this.ingest(orgId, {
      organizationId: orgId,
      configId,
      gatewayCode,
      webhookSecret: target.webhookSecret,
      rawBody,
      headers,
    });
    if (!answer) return;

    // Stamps the config only now, since an answer means the signature matched its secret
    await this.configService
      .markWebhookReceived(configId)
      .catch((error: unknown) =>
        this.logger.warn(
          `[payment-webhook] could not stamp config ${configId}: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );

    if (answer.paymentEvents && answer.paymentEvents.length > 0) {
      await this.dispatcher.dispatch(orgId, answer.paymentEvents);
    }
  }

  // Sends the webhook to payments-service, answering null when its signature was refused; any other failure is thrown
  private async ingest(orgId: string, payload: object): Promise<PaymentsIngestResponse | null> {
    try {
      return await this.nats.send<PaymentsIngestResponse>({ orgId }, 'payments', 'payments.webhooks.ingest', payload);
    } catch (error: unknown) {
      if (errorStatus(error) !== SIGNATURE_REFUSED) throw error;
      this.logger.error(`[payment-webhook] signature refused for org ${orgId} — dropped`);
      return null;
    }
  }
}
