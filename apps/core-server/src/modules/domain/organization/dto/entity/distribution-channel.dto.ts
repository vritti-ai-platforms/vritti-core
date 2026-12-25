import { ApiProperty } from '@nestjs/swagger';
import type { DistributionChannelWithUse } from '../../repositories/distribution-channel.repository';

export class DistributionChannelDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  organizationId: string;

  @ApiProperty({ example: 'Wholesale' })
  name: string;

  @ApiProperty({ example: 'wholesale' })
  code: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 1 })
  sortOrder: number;

  @ApiProperty({ example: 2, description: 'Sales organizations that sell through the channel' })
  salesOrganizationCount: number;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a channel row with how many sales orgs sell through it
  static from(row: DistributionChannelWithUse): DistributionChannelDto {
    const dto = new DistributionChannelDto();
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
