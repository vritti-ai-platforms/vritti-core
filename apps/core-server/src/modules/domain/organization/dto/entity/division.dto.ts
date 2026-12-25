import { ApiProperty } from '@nestjs/swagger';
import type { DivisionWithUse } from '../../repositories/division.repository';

export class DivisionDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  organizationId: string;

  @ApiProperty({ example: 'Medicines' })
  name: string;

  @ApiProperty({ example: 'medicines' })
  code: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 1 })
  sortOrder: number;

  @ApiProperty({ example: 2, description: 'Sales organizations that sell the division' })
  salesOrganizationCount: number;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a division row with how many sales orgs sell it
  static from(row: DivisionWithUse): DivisionDto {
    const dto = new DivisionDto();
    dto.id = row.id;
    dto.organizationId = row.organizationId;
    dto.name = row.name;
    dto.code = row.code;
    dto.isActive = row.isActive;
    dto.sortOrder = row.sortOrder;
    dto.salesOrganizationCount = row.salesOrganizationCount;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
