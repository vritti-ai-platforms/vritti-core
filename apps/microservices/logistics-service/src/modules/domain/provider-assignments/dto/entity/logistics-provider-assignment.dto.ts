import type { ProviderAssignment } from '@/db/schema';

export class LogisticsProviderAssignmentDto {
  id: string;
  legalEntityId: string | null;
  siteId: string | null;
  providerCode: string;
  logisticsProviderAccountId: string | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;

  // Builds one level's setting for a provider
  static from(row: ProviderAssignment): LogisticsProviderAssignmentDto {
    const dto = new LogisticsProviderAssignmentDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.providerCode = row.providerCode;
    dto.logisticsProviderAccountId = row.logisticsProviderAccountId;
    dto.isEnabled = row.isEnabled;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
