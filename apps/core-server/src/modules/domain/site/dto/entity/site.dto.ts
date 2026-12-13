import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { Site, SiteMetadata, SiteType } from '@/db/schema';

export class SiteDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  organizationId: string;

  @ApiProperty({ example: 'Mysore Outlet' })
  name: string;

  @ApiProperty({ example: 'mysore' })
  code: string;

  @ApiProperty({ enum: ['OUTLET', 'WAREHOUSE', 'PRODUCTION'] })
  type: SiteType;

  @ApiPropertyOptional({ example: 'uuid-here', nullable: true })
  groupId: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 0 })
  sortOrder: number;

  @ApiProperty({ example: 'Asia/Kolkata' })
  timezone: string;

  @ApiProperty({ example: 'uuid-here' })
  legalEntityId: string;

  @ApiPropertyOptional({ example: 'uuid-here', nullable: true })
  registrationId: string | null;

  @ApiPropertyOptional({ nullable: true })
  metadata: SiteMetadata | null;

  @ApiProperty({ description: 'Whether the site takes cash on delivery orders', example: false })
  codEnabled: boolean;

  @ApiPropertyOptional({
    description:
      "The largest order the site takes cash on delivery for, in its legal entity's currency; null = no limit",
    type: CurrencyAmountDto,
    example: { currency: 'INR', value: '5000.00' },
    nullable: true,
  })
  codMaxAmount: CurrencyAmountDto | null;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a Site entity, its COD limit in the legal entity's currency
  static from(site: Site, currencyCode?: string): SiteDto {
    const dto = new SiteDto();
    dto.id = site.id;
    dto.organizationId = site.organizationId;
    dto.name = site.name;
    dto.code = site.code;
    dto.type = site.type;
    dto.groupId = site.groupId ?? null;
    dto.isActive = site.isActive;
    dto.sortOrder = site.sortOrder;
    dto.timezone = site.timezone;
    dto.legalEntityId = site.legalEntityId;
    dto.registrationId = site.registrationId ?? null;
    dto.metadata = site.metadata ?? null;
    dto.codEnabled = site.codEnabled;
    dto.codMaxAmount = currencyCode ? CurrencyAmountDto.from(site.codMaxAmount, currencyCode) : null;
    dto.createdAt = site.createdAt.toISOString();
    dto.updatedAt = site.updatedAt.toISOString();
    return dto;
  }
}
