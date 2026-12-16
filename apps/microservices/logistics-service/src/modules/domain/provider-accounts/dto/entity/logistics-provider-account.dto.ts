import type { LogisticsAccountMode, LogisticsPricingBasis } from '@/db/schema';
import { type LogisticsProviderAccountStatus, logisticsProviderAccountStatus } from '../../provider-account-status';
import type { ProviderAccountDetail } from '../../repositories/provider-accounts.repository';

export class LogisticsProviderAccountDto {
  id: string;
  providerCode: string;
  label: string;
  mode: LogisticsAccountMode;
  hasWebhookSecret: boolean;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  pricingBasis: LogisticsPricingBasis;
  volumetricDivisor: number;
  multiPackageEnabled: boolean;
  verifiedAt: string | null;
  webhookCode: string;
  webhookVerifiedAt: string | null;
  lastWebhookAt: string | null;
  status: LogisticsProviderAccountStatus;
  assignmentCount: number;
  createdAt: string;
  updatedAt: string;

  // Builds the account's public shape; the credentials and the webhook secret never leave logistics
  static from(row: ProviderAccountDetail): LogisticsProviderAccountDto {
    const dto = new LogisticsProviderAccountDto();
    dto.id = row.id;
    dto.providerCode = row.providerCode;
    dto.label = row.label;
    dto.mode = row.mode;
    dto.hasWebhookSecret = row.webhookSecret !== null;
    dto.verifiedAt = row.verifiedAt?.toISOString() ?? null;
    dto.webhookCode = row.webhookCode;
    dto.webhookVerifiedAt = row.webhookVerifiedAt?.toISOString() ?? null;
    dto.lastWebhookAt = row.lastWebhookAt?.toISOString() ?? null;
    dto.logoLightUrl = row.logoLightUrl ?? null;
    dto.logoDarkUrl = row.logoDarkUrl ?? null;
    dto.pricingBasis = row.pricingBasis;
    dto.volumetricDivisor = row.volumetricDivisor;
    dto.multiPackageEnabled = row.multiPackageEnabled;
    dto.status = logisticsProviderAccountStatus(row);
    dto.assignmentCount = row.assignmentCount;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
