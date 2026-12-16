import type { LogisticsAccountMode, LogisticsPricingBasis, ProviderAccount } from '@/db/schema';

export class CourierAccountDto {
  id: string;
  providerCode: string;
  label: string;
  mode: LogisticsAccountMode;
  pricingBasis: LogisticsPricingBasis;
  volumetricDivisor: number;
  multiPackageEnabled: boolean;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  verifiedAt: string | null;

  // Builds what a caller ships with; the credentials, webhook code and webhook secret never leave logistics
  static from(row: ProviderAccount): CourierAccountDto {
    const dto = new CourierAccountDto();
    dto.id = row.id;
    dto.providerCode = row.providerCode;
    dto.label = row.label;
    dto.mode = row.mode;
    dto.pricingBasis = row.pricingBasis;
    dto.volumetricDivisor = row.volumetricDivisor;
    dto.multiPackageEnabled = row.multiPackageEnabled;
    dto.logoLightUrl = row.logoLightUrl ?? null;
    dto.logoDarkUrl = row.logoDarkUrl ?? null;
    dto.verifiedAt = row.verifiedAt?.toISOString() ?? null;
    return dto;
  }
}
