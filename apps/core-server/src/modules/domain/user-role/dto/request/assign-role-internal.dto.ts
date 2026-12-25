import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { AssignmentTypeValues } from '@/db/schema';

export class AssignRoleInternalDto {
  @ApiProperty({ description: 'Role ID', example: 'uuid-here' })
  @IsUUID('7')
  roleId: string;

  @ApiPropertyOptional({
    description: 'Target site ID (at most one target; all omitted = org-wide)',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID('7')
  siteId?: string;

  @ApiPropertyOptional({ description: "Target legal entity ID (covers all the entity's sites)", example: 'uuid-here' })
  @IsOptional()
  @IsUUID('7')
  legalEntityId?: string;

  @ApiPropertyOptional({
    description: "Target purchasing organization ID (the purchasing organization's own workspace)",
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingOrganizationId?: string;

  @ApiPropertyOptional({
    description: "Target sales organization ID (the sales organization's own workspace)",
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID('7')
  salesOrganizationId?: string;

  @ApiPropertyOptional({
    description:
      'Purchasing groups the assignment is limited to; only with purchasingOrganizationId, omitted or empty = every group',
    type: [String],
    example: ['uuid-here'],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  purchasingGroupIds?: string[];

  @ApiPropertyOptional({
    description: 'Assignment type',
    enum: ['DIRECT', 'INHERITED'],
    example: 'DIRECT',
  })
  @IsOptional()
  @IsEnum(AssignmentTypeValues)
  assignmentType?: string;
}
