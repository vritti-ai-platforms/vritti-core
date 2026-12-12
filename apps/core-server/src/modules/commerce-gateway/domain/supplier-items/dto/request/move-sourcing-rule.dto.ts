import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { type MoveType, MoveTypeValues } from '@vritti/api-sdk/ordering';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';

export class MoveSourcingRuleDto {
  @ApiProperty({ description: 'The supplier to move in the order' })
  @IsUUID('7')
  supplierId: string;

  @ApiProperty({ description: 'The supplier it goes next to' })
  @IsUUID('7')
  anchorSupplierId: string;

  @ApiProperty({ description: 'Right before or right after the anchor', enum: Object.values(MoveTypeValues) })
  @IsIn(Object.values(MoveTypeValues))
  type: MoveType;

  @ApiPropertyOptional({ description: 'First day the move applies (ISO date); no start when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  from?: string | null;

  @ApiPropertyOptional({ description: 'Last day the move applies (ISO date); no end when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  until?: string | null;
}
