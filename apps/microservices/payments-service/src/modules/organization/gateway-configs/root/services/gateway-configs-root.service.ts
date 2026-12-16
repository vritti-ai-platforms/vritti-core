import type { PaymentGatewayConfigDto } from '@domain/gateway-configs/dto/entity/payment-gateway-config.dto';
import type { CreatePaymentGatewayConfigDto } from '@domain/gateway-configs/dto/request/create-payment-gateway-config.dto';
import type { PaymentGatewayConfigVerificationResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-config-verification-response.dto';
import type { PaymentGatewayConfigsPageResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-configs-page-response.dto';
import { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PaymentCheckoutMode } from '@/db/schema';
import { GatewaysService } from '@/modules/internal/gateways/root/services/gateways.service';
import { gatewayInUse, isForeignKeyViolation } from '../../gateway-in-use';

@Injectable()
export class GatewayConfigsRootService {
  constructor(
    private readonly gatewayConfigService: GatewayConfigsDomainService,
    private readonly gateways: GatewaysService,
  ) {}

  // Connects one of the organization's own gateways once the gateway has accepted its keys
  async create(orgId: string, dto: CreatePaymentGatewayConfigDto): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    const keysVerifiedAt = await this.gateways.verifyCredentials(
      dto.gatewayCode,
      this.gatewayConfigService.prepareCredentials(dto.gatewayCode, dto.credentials),
    );
    return this.gatewayConfigService.create(orgId, dto, keysVerifiedAt);
  }

  // Sets how an own gateway's checkout opens; Vritti's gateways are refused by the guard
  async updateCheckoutMode(id: string, checkoutMode: PaymentCheckoutMode): Promise<SuccessResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('organization', id);
    return this.gatewayConfigService.updateCheckoutMode(existing, checkoutMode);
  }

  // Has the gateway check an own gateway's stored credentials, then records the pass on it
  async verify(id: string): Promise<PaymentGatewayConfigVerificationResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('organization', id);
    const { gatewayCode, credentials } = this.gatewayConfigService.decryptCredentials(existing);
    await this.gateways.verifyCredentials(gatewayCode, credentials);
    return this.gatewayConfigService.markVerified(existing);
  }

  // Returns one gateway the organization can see
  async findById(id: string): Promise<PaymentGatewayConfigDto> {
    return this.gatewayConfigService.findById('organization', id);
  }

  // Returns one page of the gateways the organization can see, its own and Vritti's
  async table(page: TablePageRequest): Promise<PaymentGatewayConfigsPageResponseDto> {
    return this.gatewayConfigService.findForTable('organization', page);
  }

  // Lists every gateway the organization can use, its own and Vritti's, for pickers
  async list(): Promise<PaymentGatewayConfigDto[]> {
    return this.gatewayConfigService.list('organization');
  }

  // Removes an own gateway; the guard read carries its payout account count
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('organization', id);
    try {
      return await this.gatewayConfigService.delete(existing);
    } catch (error: unknown) {
      // Map the foreign key a payout account added after the count was read still holds
      if (isForeignKeyViolation(error)) throw gatewayInUse('Payout accounts pay out through this gateway.');
      throw error;
    }
  }
}
