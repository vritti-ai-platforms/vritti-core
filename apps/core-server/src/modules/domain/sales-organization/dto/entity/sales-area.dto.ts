import { ApiProperty } from '@nestjs/swagger';
import type { SalesAreaDetail } from '../../repositories/sales-area.repository';

export class SalesAreaDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  organizationId: string;

  @ApiProperty({ example: 'uuid-here' })
  salesOrganizationId: string;

  @ApiProperty({ example: 'Sanjeevani India' })
  salesOrganizationName: string;

  @ApiProperty({ example: 'uuid-here', description: "The sales organization's legal entity" })
  legalEntityId: string;

  @ApiProperty({ example: 'uuid-here' })
  distributionChannelId: string;

  @ApiProperty({ example: 'Intercompany' })
  channelName: string;

  @ApiProperty({ example: 'uuid-here' })
  divisionId: string;

  @ApiProperty({ example: 'General' })
  divisionName: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 4, description: 'Sites that supply other sites through it' })
  internalSupplySiteCount: number;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-24T10:30:00Z' })
  updatedAt: string;

  // Creates a DTO from a sales area row with its sales org, channel and division names
  static from(row: SalesAreaDetail): SalesAreaDto {
    const dto = new SalesAreaDto();
    dto.id = row.id;
    dto.organizationId = row.organizationId;
    dto.salesOrganizationId = row.salesOrganizationId;
    dto.salesOrganizationName = row.salesOrganizationName;
    dto.legalEntityId = row.legalEntityId;
    dto.distributionChannelId = row.distributionChannelId;
    dto.channelName = row.channelName;
    dto.divisionId = row.divisionId;
    dto.divisionName = row.divisionName;
    dto.isActive = row.isActive;
    dto.internalSupplySiteCount = row.internalSupplySiteCount;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
