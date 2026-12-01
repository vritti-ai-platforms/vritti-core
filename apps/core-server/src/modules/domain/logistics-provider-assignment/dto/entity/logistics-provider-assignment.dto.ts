import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { LogisticsProviderAssignment } from '@/db/schema';

export class LogisticsProviderAssignmentDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiPropertyOptional({ description: "Set on a legal entity's row", nullable: true })
  legalEntityId: string | null;

  @ApiPropertyOptional({ description: "Set on a site's row", nullable: true })
  siteId: string | null;

  @ApiProperty({ example: 'shadowfax' })
  providerCode: string;

  @ApiPropertyOptional({ description: 'The account this level ships with; may be empty when off', nullable: true })
  logisticsProviderAccountId: string | null;

  @ApiProperty({ description: 'False switches the provider off at this level and below', example: true })
  isEnabled: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;

  static from(row: LogisticsProviderAssignment): LogisticsProviderAssignmentDto {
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
