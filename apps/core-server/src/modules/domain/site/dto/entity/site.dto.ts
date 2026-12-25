import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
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

  @ApiPropertyOptional({
    example: 'uuid-here',
    nullable: true,
    description:
      'The sales area (sales organization, channel, division) the site supplies other sites of the organization under',
  })
  internalSupplySalesAreaId: string | null;

  @ApiProperty({ type: AddressDto, description: "Where the site is, in its legal entity's country" })
  address: AddressDto;

  @ApiPropertyOptional({ nullable: true })
  metadata: SiteMetadata | null;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a Site entity
  static from(site: Site): SiteDto {
    const dto = new SiteDto();
    dto.id = site.id;
    dto.organizationId = site.organizationId;
    dto.name = site.name;
    dto.code = site.code;
    dto.type = site.type;
    dto.isActive = site.isActive;
    dto.sortOrder = site.sortOrder;
    dto.timezone = site.timezone;
    dto.legalEntityId = site.legalEntityId;
    dto.registrationId = site.registrationId;
    dto.internalSupplySalesAreaId = site.internalSupplySalesAreaId;
    dto.address = site.address;
    dto.metadata = site.metadata ?? null;
    dto.createdAt = site.createdAt.toISOString();
    dto.updatedAt = site.updatedAt.toISOString();
    return dto;
  }
}
