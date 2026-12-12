import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  type LogisticsAccountMode,
  LogisticsAccountModeValues,
  type LogisticsPricingBasis,
  LogisticsPricingBasisValues,
} from '@/db/schema';
import {
  type LogisticsProviderAccountStatus,
  LogisticsProviderAccountStatusValues,
  logisticsProviderAccountStatus,
} from '../../logistics-provider-account-status';
import type { LogisticsProviderAccountDetail } from '../../repositories/logistics-provider-account.repository';

export class LogisticsProviderAccountDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'shadowfax' })
  providerCode: string;

  @ApiProperty({ description: "The name staff tell the provider's accounts apart by", example: 'Main' })
  label: string;

  @ApiProperty({
    description: "Whether the account belongs to the provider's test system or its live one",
    enum: Object.values(LogisticsAccountModeValues),
    example: 'LIVE',
  })
  mode: LogisticsAccountMode;

  @ApiProperty({ description: 'Whether a webhook signing secret is on file', example: false })
  hasWebhookSecret: boolean;

  @ApiPropertyOptional({ description: "The catalog provider's logo for light backgrounds", nullable: true })
  logoLightUrl: string | null;

  @ApiPropertyOptional({ description: "The catalog provider's logo for dark backgrounds", nullable: true })
  logoDarkUrl: string | null;

  @ApiProperty({
    description:
      'How an order of several packages is priced: PER_PACKAGE prices each package on its own weight and size and adds them up, TOTAL_WEIGHT prices them together on their combined weight',
    enum: Object.values(LogisticsPricingBasisValues),
    example: 'PER_PACKAGE',
  })
  pricingBasis: LogisticsPricingBasis;

  @ApiProperty({
    description: 'Length × width × height in cm, divided by this, gives the volumetric weight in kg',
    example: 5000,
  })
  volumetricDivisor: number;

  @ApiProperty({
    description: 'Whether the courier has enabled multi-package shipments on this account',
    example: false,
  })
  multiPackageEnabled: boolean;

  @ApiPropertyOptional({
    description: 'When the stored credentials last passed the provider check',
    example: '2024-01-15T10:30:00Z',
    nullable: true,
  })
  verifiedAt: string | null;

  @ApiProperty({
    description: "The last segment of the account's webhook URL, for cloud to build the URL staff register",
    example: 'k3v9x2m7q8w4e6r1t5y0',
  })
  webhookCode: string;

  @ApiPropertyOptional({
    description: "When the first update reached the account's webhook URL",
    example: '2024-01-15T10:30:00Z',
    nullable: true,
  })
  webhookVerifiedAt: string | null;

  @ApiPropertyOptional({
    description: 'When the latest update arrived',
    example: '2024-01-15T10:30:00Z',
    nullable: true,
  })
  lastWebhookAt: string | null;

  @ApiProperty({
    description: 'ACTIVE ships; CREDENTIALS_NOT_VERIFIED does not',
    enum: Object.values(LogisticsProviderAccountStatusValues),
    example: 'ACTIVE',
  })
  status: LogisticsProviderAccountStatus;

  @ApiProperty({ description: 'How many levels ship with this account', example: 2 })
  assignmentCount: number;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;

  // The credentials and the webhook secret never leave core
  static from(row: LogisticsProviderAccountDetail): LogisticsProviderAccountDto {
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
