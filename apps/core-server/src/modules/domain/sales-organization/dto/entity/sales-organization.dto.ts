import { ApiProperty } from '@nestjs/swagger';
import type { SalesOrganizationDetail } from '../../repositories/sales-organization.repository';

export class SalesOrganizationDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  organizationId: string;

  @ApiProperty({ example: 'uuid-here', description: 'The legal entity that sells through it' })
  legalEntityId: string;

  @ApiProperty({ example: 'Sanjeevani Healthcare Pvt Ltd' })
  legalEntityName: string;

  @ApiProperty({ example: 'Sanjeevani Online' })
  name: string;

  @ApiProperty({ example: 'sanjeevani-online' })
  code: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 1 })
  sortOrder: number;

  @ApiProperty({ example: 2, description: 'Sales areas of the sales organization (channel × division)' })
  salesAreaCount: number;

  @ApiProperty({ example: 4, description: 'Sites allowed to ship for any of its channels' })
  deliveringSiteCount: number;

  @ApiProperty({ example: 3, description: 'Sites that supply other sites through one of its sales areas' })
  internalSupplySiteCount: number;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a sales organization row with its legal entity's name and counts
  static from(row: SalesOrganizationDetail): SalesOrganizationDto {
    const dto = new SalesOrganizationDto();
    dto.id = row.id;
    dto.organizationId = row.organizationId;
    dto.legalEntityId = row.legalEntityId;
    dto.legalEntityName = row.legalEntityName;
    dto.name = row.name;
    dto.code = row.code;
    dto.isActive = row.isActive;
    dto.sortOrder = row.sortOrder;
    dto.salesAreaCount = row.salesAreaCount;
    dto.deliveringSiteCount = row.deliveringSiteCount;
    dto.internalSupplySiteCount = row.internalSupplySiteCount;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
