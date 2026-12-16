import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import type { CheckProviderServiceabilityDto } from '@domain/providers/dto/request/check-provider-serviceability.dto';
import type { EstimateProviderChargeDto } from '@domain/providers/dto/request/estimate-provider-charge.dto';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import type {
  ProviderDescriptor,
  ProviderEstimate,
  ProviderServiceability,
} from '@domain/providers/provider-transport';
import { Injectable } from '@nestjs/common';

export interface ProviderListResult {
  providers: ProviderDescriptor[];
}

export type EstimateProviderChargeResult = ProviderEstimate;

export type CheckProviderServiceabilityResult = ProviderServiceability;

@Injectable()
export class ProvidersService {
  constructor(
    private readonly registry: ProviderRegistry,
    private readonly accounts: ProviderAccountsDomainService,
  ) {}

  list(): ProviderListResult {
    return { providers: this.registry.available() };
  }

  // Asks the account's provider what a parcel would cost to carry; nothing is booked or persisted here
  async estimateCharge(dto: EstimateProviderChargeDto): Promise<EstimateProviderChargeResult> {
    const account = await this.accounts.requireConnection(dto.accountId);
    return this.registry.resolve(account.providerCode).estimateCharge(account.credentials, account.mode, {
      pickupPostalCode: dto.pickupPostalCode,
      deliveryPostalCode: dto.deliveryPostalCode,
      weightGrams: dto.weightGrams,
      paymentMode: dto.paymentMode,
    });
  }

  // Asks the account's provider whether it carries a parcel between two postal codes; nothing is booked or persisted
  async checkServiceability(dto: CheckProviderServiceabilityDto): Promise<CheckProviderServiceabilityResult> {
    const account = await this.accounts.requireConnection(dto.accountId);
    return this.registry.resolve(account.providerCode).checkServiceability(account.credentials, account.mode, {
      pickupPostalCode: dto.pickupPostalCode,
      deliveryPostalCode: dto.deliveryPostalCode,
    });
  }
}
