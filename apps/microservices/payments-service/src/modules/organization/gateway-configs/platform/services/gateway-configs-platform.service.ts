import type { PaymentGatewayConfigDto } from '@domain/gateway-configs/dto/entity/payment-gateway-config.dto';
import type { CreatePlatformPaymentGatewayConfigDto } from '@domain/gateway-configs/dto/request/create-platform-payment-gateway-config.dto';
import type { PaymentGatewayConfigVerificationResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-config-verification-response.dto';
import type { PaymentGatewayConfigsPageResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-configs-page-response.dto';
import {
  GatewayConfigsDomainService,
  type UpdatePlatformPaymentGatewayConfigData,
} from '@domain/gateway-configs/services/gateway-configs.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { GatewaysService } from '@/modules/internal/gateways/root/services/gateways.service';
import { gatewayInUse, isForeignKeyViolation } from '../../gateway-in-use';

@Injectable()
export class GatewayConfigsPlatformService {
  constructor(
    private readonly gatewayConfigService: GatewayConfigsDomainService,
    private readonly gateways: GatewaysService,
  ) {}

  // Sets up one of Vritti's gateways, which must split since Vritti pays each organization its share
  async create(dto: CreatePlatformPaymentGatewayConfigDto): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    if (!this.gateways.supportsSplit(dto.gatewayCode)) {
      throw new BadRequestException({
        label: 'Split Payments Required',
        detail:
          "Vritti's gateways pay each organization its share, so they need a gateway that can split payments. This one cannot.",
        errors: [{ field: 'gatewayCode', message: 'Cannot split payments' }],
      });
    }
    const keysVerifiedAt = await this.verifyKeys(dto.gatewayCode, dto.credentials);
    return this.gatewayConfigService.createPlatform(dto, keysVerifiedAt);
  }

  // Updates a platform row; its gateway never changes, since organizations' payout accounts exist only there
  async update(id: string, dto: UpdatePlatformPaymentGatewayConfigData): Promise<SuccessResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('platform', id);
    if (dto.gatewayCode !== undefined && dto.gatewayCode !== existing.gatewayCode) {
      throw new ConflictException({
        label: 'Gateway Cannot Change',
        detail:
          'Payout accounts registered under this gateway only exist at that gateway. Remove this row and set up a new one to switch.',
        errors: [{ field: 'gatewayCode', message: 'Cannot change once set up' }],
      });
    }
    const keysVerifiedAt =
      dto.credentials !== undefined ? await this.verifyKeys(existing.gatewayCode, dto.credentials) : undefined;
    return this.gatewayConfigService.updatePlatform(existing, dto, keysVerifiedAt);
  }

  // Has the gateway check a platform row's stored credentials, then records the pass on it
  async verify(id: string): Promise<PaymentGatewayConfigVerificationResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('platform', id);
    const { gatewayCode, credentials } = this.gatewayConfigService.decryptCredentials(existing);
    await this.gateways.verifyCredentials(gatewayCode, credentials);
    return this.gatewayConfigService.markVerified(existing);
  }

  // Returns one page of Vritti's gateways on the deployment
  async table(page: TablePageRequest): Promise<PaymentGatewayConfigsPageResponseDto> {
    return this.gatewayConfigService.findForTable('platform', page);
  }

  // Lists Vritti's gateways on the deployment
  async list(): Promise<PaymentGatewayConfigDto[]> {
    return this.gatewayConfigService.list('platform');
  }

  // Removes a platform row; organizations' payout accounts are invisible here, so the foreign key is the only guard
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.gatewayConfigService.requireWritable('platform', id);
    try {
      return await this.gatewayConfigService.delete(existing);
    } catch (error: unknown) {
      if (isForeignKeyViolation(error)) {
        throw gatewayInUse("Organizations' payout accounts pay out through this Vritti gateway.");
      }
      throw error;
    }
  }

  // Validates the submitted credential fields for the gateway, then has the gateway itself accept them
  private verifyKeys(gatewayCode: string, credentials: Record<string, string>): Promise<Date> {
    return this.gateways.verifyCredentials(
      gatewayCode,
      this.gatewayConfigService.prepareCredentials(gatewayCode, credentials),
    );
  }
}
