import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignedRoleResponseDto {
  @ApiProperty({ example: 'store-manager' })
  roleCode: string;
  @ApiProperty({ example: 'Store Manager' })
  roleName: string;
  @ApiProperty({ example: 'SITE', enum: ['SITE', 'SALES_ORG', 'PURCHASING_ORG', 'LE', 'ORG'] })
  targetType: 'SITE' | 'SALES_ORG' | 'PURCHASING_ORG' | 'LE' | 'ORG';
  @ApiPropertyOptional({ example: 'uuid-here', nullable: true })
  targetId: string | null;
}
