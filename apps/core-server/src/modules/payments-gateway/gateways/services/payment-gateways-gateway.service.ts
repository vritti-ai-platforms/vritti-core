import { Injectable, Logger } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { CreatePaymentGatewayConfigDto } from '@/modules/core-api/structure/payment-gateway-configs/dto/request/create-payment-gateway-config.dto';
import type { CreatePlatformPaymentGatewayConfigDto } from '@/modules/core-api/structure/payment-gateway-configs/dto/request/create-platform-payment-gateway-config.dto';
import type { UpdatePlatformPaymentGatewayConfigDto } from '@/modules/core-api/structure/payment-gateway-configs/dto/request/update-platform-payment-gateway-config.dto';
import type { PaymentGatewayConfigDto } from '@/modules/core-api/structure/payment-gateway-configs/dto/response/payment-gateway-config.dto';
import type { PaymentGatewayConfigVerificationResponseDto } from '@/modules/core-api/structure/payment-gateway-configs/dto/response/payment-gateway-config-verification-response.dto';
import type { PaymentGatewayConfigsPageResponseDto } from '@/modules/core-api/structure/payment-gateway-configs/dto/response/payment-gateway-configs-page-response.dto';
import type { PaymentEventResponseDto } from '../../intents/dto/response/payment-event-response.dto';
import type { PaymentIntentResponseDto } from '../../intents/dto/response/payment-intent-response.dto';
import {
  checkoutCallbackBaseFor,
  checkoutCallbackPaths,
  GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE,
} from '../../intents/payment-intent-shapes';
import type { PaymentCheckoutMode } from '../../payment-enums';
import type { PaymentGatewayOptionDto } from '../dto/response/payment-gateway-option.dto';

const WEBHOOK_CHECK_AMOUNT_MINOR = '1000';
const WEBHOOK_CHECK_CURRENCY = 'INR';

export interface VerificationPaymentOptions {
  callbackOrigin?: string;
  payer?: { name?: string; email?: string; phone?: string };
}

export interface VerificationCheckout {
  gateway: string;
  keyId: string | null;
  orderId: string | null;
  url: string | null;
  amount: number;
  currency: string;
}

export interface WebhookCheckStarted {
  paymentIntentId: string;
  checkout: VerificationCheckout;
  callbackPath: string;
  cancelPath: string;
}

export interface WebhookCheckStatus {
  status: string;
  failureMessage: string | null;
}

export interface WebhookCheckGatewayResponse {
  paymentIntentId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}

@Injectable()
export class PaymentGatewaysGatewayService {
  private readonly logger = new Logger(PaymentGatewaysGatewayService.name);

  constructor(private readonly nats: NatsClientService) {}

  // Connects one of the organization's own gateways once the gateway accepts its keys
  create(dto: CreatePaymentGatewayConfigDto): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    this.logger.log(`payments.gatewayConfigs.create — gateway: ${dto.gatewayCode}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.create', dto);
  }

  // Sets up one of Vritti's gateways on this deployment
  createPlatform(dto: CreatePlatformPaymentGatewayConfigDto): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    this.logger.log(`payments.gatewayConfigs.platform.create — gateway: ${dto.gatewayCode}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.platform.create', dto);
  }

  // Updates a platform row's credentials or fee
  updatePlatform(id: string, dto: UpdatePlatformPaymentGatewayConfigDto): Promise<SuccessResponseDto> {
    this.logger.log(`payments.gatewayConfigs.platform.update — id: ${id}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.platform.update', { id, ...dto });
  }

  // Sets how an own gateway's checkout opens for shoppers
  updateCheckoutMode(id: string, checkoutMode: PaymentCheckoutMode): Promise<SuccessResponseDto> {
    this.logger.log(`payments.gatewayConfigs.updateCheckoutMode — id: ${id}, checkoutMode: ${checkoutMode}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.updateCheckoutMode', { id, checkoutMode });
  }

  // Has the gateway check an own config's stored credentials
  verify(id: string): Promise<PaymentGatewayConfigVerificationResponseDto> {
    this.logger.log(`payments.gatewayConfigs.verify — id: ${id}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.verify', { id });
  }

  // Has the gateway check a platform row's stored credentials
  verifyPlatform(id: string): Promise<PaymentGatewayConfigVerificationResponseDto> {
    this.logger.log(`payments.gatewayConfigs.platform.verify — id: ${id}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.platform.verify', { id });
  }

  // Opens the verification payment on a config and answers what the browser needs to pay it
  async startWebhookCheck(
    orgId: string,
    id: string,
    options: VerificationPaymentOptions = {},
  ): Promise<WebhookCheckStarted> {
    this.logger.log(`payments.gatewayConfigs.startWebhookCheck — id: ${id}`);
    const intent = await this.nats.send<PaymentIntentResponseDto>(
      'payments',
      'payments.gatewayConfigs.startWebhookCheck',
      {
        id,
        ...checkoutCallbackBaseFor(options.callbackOrigin, orgId),
        ...(options.payer ? { payer: { ...options.payer } } : {}),
      },
    );
    return {
      paymentIntentId: intent.id,
      ...checkoutCallbackPaths(orgId, intent.id),
      checkout: verificationCheckout(intent),
    };
  }

  // Hands a verification payment's signed checkout result to payments-service, which settles and refunds it
  async confirmWebhookCheck(configId: string, response: WebhookCheckGatewayResponse): Promise<{ status: string }> {
    const found = await this.nats.send<PaymentIntentResponseDto>('payments', 'payments.intents.get', {
      paymentIntentId: response.paymentIntentId,
    });
    if (
      found.reference.type !== GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE ||
      found.reference.id !== configId ||
      found.configId !== configId
    ) {
      throw new BadRequestException({
        label: 'Not A Verification Payment',
        detail: 'That payment is not this gateway’s verification payment.',
        errors: [{ field: 'paymentIntentId', message: 'Not a verification payment' }],
      });
    }

    this.logger.log(`payments.intents.confirm — webhook check intent: ${found.id}`);
    const { intent } = await this.nats.send<{ intent: PaymentIntentResponseDto; events: PaymentEventResponseDto[] }>(
      'payments',
      'payments.intents.confirm',
      {
        paymentIntentId: response.paymentIntentId,
        gatewayResponse: { orderId: response.orderId, paymentId: response.paymentId, signature: response.signature },
      },
    );
    return { status: intent.status };
  }

  // Returns one gateway the organization can see
  findById(id: string): Promise<PaymentGatewayConfigDto> {
    this.logger.log(`payments.gatewayConfigs.findById — id: ${id}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.findById', { id });
  }

  // Resolves one table page of the gateways the organization can see
  findForTablePage(page: TablePageRequest): Promise<PaymentGatewayConfigsPageResponseDto> {
    this.logger.log('payments.gatewayConfigs.table');
    return this.nats.send('payments', 'payments.gatewayConfigs.table', { page });
  }

  // Resolves one table page of Vritti's gateways on this deployment
  findPlatformForTablePage(page: TablePageRequest): Promise<PaymentGatewayConfigsPageResponseDto> {
    this.logger.log('payments.gatewayConfigs.platform.table');
    return this.nats.send('payments', 'payments.gatewayConfigs.platform.table', { page });
  }

  // Lists every gateway the organization can use, its own and Vritti's
  list(): Promise<PaymentGatewayConfigDto[]> {
    this.logger.log('payments.gatewayConfigs.list');
    return this.nats.send('payments', 'payments.gatewayConfigs.list', {});
  }

  // Lists Vritti's gateways on this deployment
  listPlatform(): Promise<PaymentGatewayConfigDto[]> {
    this.logger.log('payments.gatewayConfigs.platform.list');
    return this.nats.send('payments', 'payments.gatewayConfigs.platform.list', {});
  }

  // Lists the gateways payments-service can charge through, with the credential fields each one takes
  async listGateways(): Promise<PaymentGatewayOptionDto[]> {
    this.logger.log('payments.gateways.list');
    const { gateways } = await this.nats.send<{ gateways: PaymentGatewayOptionDto[] }>(
      'payments',
      'payments.gateways.list',
      {},
    );
    return gateways;
  }

  // Reports where one of a config's verification payments stands
  findWebhookCheck(id: string, paymentIntentId: string): Promise<WebhookCheckStatus> {
    this.logger.log(`payments.gatewayConfigs.findWebhookCheck — id: ${id}, intent: ${paymentIntentId}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.findWebhookCheck', { id, paymentIntentId });
  }

  // Removes one of the organization's own gateways
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`payments.gatewayConfigs.delete — id: ${id}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.delete', { id });
  }

  // Removes one of Vritti's gateways on this deployment
  deletePlatform(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`payments.gatewayConfigs.platform.delete — id: ${id}`);
    return this.nats.send('payments', 'payments.gatewayConfigs.platform.delete', { id });
  }
}

// Shapes what the browser opens a verification payment with, refusing an intent the gateway gave no checkout for
function verificationCheckout(intent: PaymentIntentResponseDto): VerificationCheckout {
  const checkout = intent.launch ?? {};
  const keyId = typeof checkout.key_id === 'string' ? checkout.key_id : null;
  const orderId = typeof checkout.order_id === 'string' ? checkout.order_id : intent.providerOrderId;
  const url = typeof checkout.url === 'string' ? checkout.url : null;
  if (!url && (!keyId || !orderId)) {
    throw new BadRequestException({
      label: 'Checkout Not Available',
      detail: 'The gateway opened the verification payment without a checkout. Try again.',
    });
  }
  return {
    gateway: intent.gatewayCode,
    keyId,
    orderId,
    url,
    amount: Number(WEBHOOK_CHECK_AMOUNT_MINOR),
    currency: WEBHOOK_CHECK_CURRENCY,
  };
}
