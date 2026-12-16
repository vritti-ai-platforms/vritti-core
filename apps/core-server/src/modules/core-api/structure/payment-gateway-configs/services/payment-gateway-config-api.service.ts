import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PaymentGatewayOptionDto } from '@/modules/payments-gateway/gateways/dto/response/payment-gateway-option.dto';
import {
  PaymentGatewaysGatewayService,
  type VerificationPaymentOptions,
} from '@/modules/payments-gateway/gateways/services/payment-gateways-gateway.service';
import type { PaymentCheckoutMode } from '@/modules/payments-gateway/payment-enums';
import type { CreatePaymentGatewayConfigDto } from '../dto/request/create-payment-gateway-config.dto';
import type { CreatePlatformPaymentGatewayConfigDto } from '../dto/request/create-platform-payment-gateway-config.dto';
import type { UpdatePlatformPaymentGatewayConfigDto } from '../dto/request/update-platform-payment-gateway-config.dto';
import type { PaymentGatewayConfigDto } from '../dto/response/payment-gateway-config.dto';
import type { PaymentGatewayConfigVerificationResponseDto } from '../dto/response/payment-gateway-config-verification-response.dto';
import type { PaymentGatewayConfigsPageResponseDto } from '../dto/response/payment-gateway-configs-page-response.dto';
import type {
  WebhookCheckStartedResponseDto,
  WebhookCheckStatusResponseDto,
} from '../dto/response/webhook-check-response.dto';

@Injectable()
export class PaymentGatewayConfigService {
  constructor(private readonly paymentGatewaysGatewayService: PaymentGatewaysGatewayService) {}

  // Connects one of the organization's own gateways; payments-service has the gateway check the keys first
  async create(dto: CreatePaymentGatewayConfigDto): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    return this.paymentGatewaysGatewayService.create(dto);
  }

  // Sets up one of Vritti's gateways, which must be one that can split payments
  async createPlatform(
    dto: CreatePlatformPaymentGatewayConfigDto,
  ): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    return this.paymentGatewaysGatewayService.createPlatform(dto);
  }

  // Updates a platform row's credentials or fee; its gateway never changes
  async updatePlatform(id: string, dto: UpdatePlatformPaymentGatewayConfigDto): Promise<SuccessResponseDto> {
    return this.paymentGatewaysGatewayService.updatePlatform(id, dto);
  }

  // Sets how an own gateway's checkout opens; Vritti's gateways are refused
  async updateCheckoutMode(id: string, checkoutMode: PaymentCheckoutMode): Promise<SuccessResponseDto> {
    return this.paymentGatewaysGatewayService.updateCheckoutMode(id, checkoutMode);
  }

  // Has the provider check an own gateway's credentials
  async verify(id: string): Promise<PaymentGatewayConfigVerificationResponseDto> {
    return this.paymentGatewaysGatewayService.verify(id);
  }

  // Has the provider check a platform row's credentials
  async verifyPlatform(id: string): Promise<PaymentGatewayConfigVerificationResponseDto> {
    return this.paymentGatewaysGatewayService.verifyPlatform(id);
  }

  // Opens the ₹10 verification payment on an own gateway that signs webhooks with its own secret
  async startWebhookCheck(
    orgId: string,
    id: string,
    options: VerificationPaymentOptions = {},
  ): Promise<WebhookCheckStartedResponseDto> {
    return this.paymentGatewaysGatewayService.startWebhookCheck(orgId, id, options);
  }

  // Returns one gateway the organization can see
  async findById(id: string): Promise<PaymentGatewayConfigDto> {
    return this.paymentGatewaysGatewayService.findById(id);
  }

  // Resolves a table page of the gateways the organization can see from the page request cloud sends
  async findForTablePage(page: TablePageRequest): Promise<PaymentGatewayConfigsPageResponseDto> {
    return this.paymentGatewaysGatewayService.findForTablePage(page);
  }

  // Resolves a table page of Vritti's gateways from the page request cloud sends
  async findPlatformForTablePage(page: TablePageRequest): Promise<PaymentGatewayConfigsPageResponseDto> {
    return this.paymentGatewaysGatewayService.findPlatformForTablePage(page);
  }

  // Lists every gateway the organization can use, its own and Vritti's, for pickers
  async list(): Promise<PaymentGatewayConfigDto[]> {
    return this.paymentGatewaysGatewayService.list();
  }

  // Lists Vritti's gateways on the deployment
  async listPlatform(): Promise<PaymentGatewayConfigDto[]> {
    return this.paymentGatewaysGatewayService.listPlatform();
  }

  // Lists the gateways payments-service can charge through, for the UI to intersect with the catalog
  async listGateways(): Promise<PaymentGatewayOptionDto[]> {
    return this.paymentGatewaysGatewayService.listGateways();
  }

  // Reports where a verification payment stands, for the dialog waiting on its outcome
  async findWebhookCheck(id: string, paymentIntentId: string): Promise<WebhookCheckStatusResponseDto> {
    return this.paymentGatewaysGatewayService.findWebhookCheck(id, paymentIntentId);
  }

  // Removes an own gateway no payout account pays out through
  async delete(id: string): Promise<SuccessResponseDto> {
    return this.paymentGatewaysGatewayService.delete(id);
  }

  // Removes a platform row no organization's payout account pays out through
  async deletePlatform(id: string): Promise<SuccessResponseDto> {
    return this.paymentGatewaysGatewayService.deletePlatform(id);
  }
}
