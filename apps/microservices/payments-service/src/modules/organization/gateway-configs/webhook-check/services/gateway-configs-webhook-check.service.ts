import { randomUUID } from 'node:crypto';
import type { FindWebhookCheckDto } from '@domain/gateway-configs/dto/request/find-webhook-check.dto';
import type {
  StartWebhookCheckDto,
  WebhookCheckPayerDto,
} from '@domain/gateway-configs/dto/request/start-webhook-check.dto';
import type { WebhookCheckStatusResponseDto } from '@domain/gateway-configs/dto/response/webhook-check-status-response.dto';
import { requiresWebhookVerification } from '@domain/gateway-configs/gateway-credential-fields';
import { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import type { PaymentIntentDto } from '@domain/payment-intents/dto/entity/payment-intent.dto';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { PaymentChannelTypeValues } from '@/db/schema';
import { GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE } from '../../../payment-intents/events/webhook-check.consumer';
import { PaymentIntentsRootService } from '../../../payment-intents/root/services/payment-intents-root.service';

const WEBHOOK_CHECK_AMOUNT_MINOR = '1000';
const WEBHOOK_CHECK_CURRENCY = 'INR';

@Injectable()
export class GatewayConfigsWebhookCheckService {
  private readonly logger = new Logger(GatewayConfigsWebhookCheckService.name);

  constructor(
    private readonly gatewayConfigService: GatewayConfigsDomainService,
    private readonly intents: PaymentIntentsRootService,
  ) {}

  // Opens the ₹10 verification payment on an own gateway whose signed webhook proves its URL and secret
  async startWebhookCheck(dto: StartWebhookCheckDto): Promise<PaymentIntentDto> {
    const existing = await this.gatewayConfigService.requireWritable('organization', dto.id);
    if (!requiresWebhookVerification(existing.gatewayCode)) {
      throw new BadRequestException({
        label: 'No Webhook Check Needed',
        detail: `${existing.gatewayCode} receives its webhook URL on every payment, so there is nothing to verify.`,
      });
    }
    if (!existing.verifiedAt) {
      throw new BadRequestException({
        label: 'Keys Not Verified',
        detail: 'Save the gateway with keys the gateway accepts before checking its webhook.',
      });
    }
    if (existing.webhookVerifiedAt) {
      throw new ConflictException({
        label: 'Webhook Already Verified',
        detail: 'This gateway’s webhook is already verified.',
      });
    }

    this.logger.log(`Opening webhook check for config ${existing.id} (${existing.gatewayCode})`);
    const customer = payerOf(dto.payer);
    return this.intents.createForConfig(
      {
        gatewayCode: existing.gatewayCode,
        type: PaymentChannelTypeValues.APP,
        amount: WEBHOOK_CHECK_AMOUNT_MINOR,
        currency: WEBHOOK_CHECK_CURRENCY,
        referenceType: GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE,
        referenceId: existing.id,
        description: 'Webhook check — refunded automatically',
        ...(dto.checkoutCallbackBase && { checkoutCallbackBase: dto.checkoutCallbackBase }),
        ...(customer && { customer }),
        // Give every press its own payment, so a closed checkout never hands back the same, possibly expired, order
        idempotencyKey: `webhook-check:${existing.id}:${randomUUID()}`,
      },
      existing,
    );
  }

  // Returns where one of this config's verification payments stands, for the dialog waiting on it
  async findWebhookCheck(dto: FindWebhookCheckDto): Promise<WebhookCheckStatusResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('organization', dto.id);
    const intent = await this.intents.get(dto.paymentIntentId);
    if (intent.reference.type !== GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE || intent.reference.id !== existing.id) {
      throw new BadRequestException({
        label: 'Not A Verification Payment',
        detail: 'That payment is not this gateway’s verification payment.',
        errors: [{ field: 'paymentIntentId', message: 'Not a verification payment' }],
      });
    }
    return { status: intent.status, failureMessage: intent.failureMessage };
  }
}

// Shapes the admin's contact details as the intent's customer, for a gateway that needs them on every payment
function payerOf(payer?: WebhookCheckPayerDto): WebhookCheckPayerDto | undefined {
  if (!payer) return undefined;
  const customer = {
    ...(payer.name?.trim() ? { name: payer.name.trim().slice(0, 200) } : {}),
    ...(payer.email?.trim() ? { email: payer.email.trim() } : {}),
    ...(payer.phone?.trim() ? { phone: payer.phone.trim().slice(0, 20) } : {}),
  };
  return Object.keys(customer).length > 0 ? customer : undefined;
}
