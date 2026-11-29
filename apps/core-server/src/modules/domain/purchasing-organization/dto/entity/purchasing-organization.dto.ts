import { ApiProperty } from '@nestjs/swagger';
import type { PurchasingOrganizationWithSiteCount } from '../../repositories/purchasing-organization.repository';

export class PurchasingOrganizationDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  organizationId: string;

  @ApiProperty({ example: 'PVS Central Purchasing' })
  name: string;

  @ApiProperty({ example: 'pvs-central' })
  code: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 0 })
  sortOrder: number;

  @ApiProperty({ example: 4, description: 'Sites assigned to the purchasing organization' })
  siteCount: number;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a purchasing organization row with its site count
  static from(row: PurchasingOrganizationWithSiteCount): PurchasingOrganizationDto {
    const dto = new PurchasingOrganizationDto();
    dto.id = row.id;
    dto.organizationId = row.organizationId;
    dto.name = row.name;
    dto.code = row.code;
    dto.isActive = row.isActive;
    dto.sortOrder = row.sortOrder;
    dto.siteCount = row.siteCount;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
