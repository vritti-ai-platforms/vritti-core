import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LogisticsProviderAssignmentResponseDto {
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
}
