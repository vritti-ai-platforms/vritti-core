import type { CheckProviderServiceabilityDto } from '@domain/providers/dto/request/check-provider-serviceability.dto';
import type { EstimateProviderChargeDto } from '@domain/providers/dto/request/estimate-provider-charge.dto';
import type { SendProviderWebhookTestDto } from '@domain/providers/dto/request/send-provider-webhook-test.dto';
import type { VerifyProviderCredentialsDto } from '@domain/providers/dto/request/verify-provider-credentials.dto';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import type {
  ProviderDescriptor,
  ProviderEstimate,
  ProviderServiceability,
} from '@domain/providers/provider-transport';
import { Injectable, Logger } from '@nestjs/common';

export interface ProviderListResult {
  providers: ProviderDescriptor[];
}

export interface VerifyProviderCredentialsResult {
  ok: true;
}

export interface SendProviderWebhookTestResult {
  reference: string;
}

export type EstimateProviderChargeResult = ProviderEstimate;

export type CheckProviderServiceabilityResult = ProviderServiceability;

@Injectable()
export class ProvidersService {
  private readonly logger = new Logger(ProvidersService.name);

  constructor(private readonly registry: ProviderRegistry) {}

  list(): ProviderListResult {
    return { providers: this.registry.available() };
  }

  // Proves an account's credentials against the provider before core stores them; nothing is persisted here
  async verifyCredentials(dto: VerifyProviderCredentialsDto): Promise<VerifyProviderCredentialsResult> {
    await this.registry.resolve(dto.providerCode).verifyCredentials(dto.credentials, dto.mode);
    this.logger.log(`Verified ${dto.providerCode} credentials (${dto.mode})`);
    return { ok: true };
  }

  // Makes the provider send an update to the account's webhook; nothing is persisted here
  async sendWebhookTest(dto: SendProviderWebhookTestDto): Promise<SendProviderWebhookTestResult> {
    const { reference } = await this.registry.resolve(dto.providerCode).sendWebhookTest(dto.credentials, dto.mode);
    this.logger.log(`Sent ${dto.providerCode} webhook test (${dto.mode}) — ${reference}`);
    return { reference };
  }

  // Asks the provider what a parcel would cost to carry; nothing is booked or persisted here
  async estimateCharge(dto: EstimateProviderChargeDto): Promise<EstimateProviderChargeResult> {
    return this.registry.resolve(dto.providerCode).estimateCharge(dto.credentials, dto.mode, {
      pickupPostalCode: dto.pickupPostalCode,
      deliveryPostalCode: dto.deliveryPostalCode,
      weightGrams: dto.weightGrams,
      paymentMode: dto.paymentMode,
    });
  }

  // Asks the provider whether it carries a parcel between two postal codes; nothing is booked or persisted here
  async checkServiceability(dto: CheckProviderServiceabilityDto): Promise<CheckProviderServiceabilityResult> {
    return this.registry.resolve(dto.providerCode).checkServiceability(dto.credentials, dto.mode, {
      pickupPostalCode: dto.pickupPostalCode,
      deliveryPostalCode: dto.deliveryPostalCode,
    });
  }
}
