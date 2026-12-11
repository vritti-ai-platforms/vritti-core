import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { type SourcingRuleKind, SourcingRuleKindValues } from '../response/sourcing-rule-response.dto';

export class UpdateSourcingRulesDto {
  @ApiProperty({ type: [String], description: "The item's sourcing rules at the site to change" })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  ids: string[];

  @ApiPropertyOptional({
    description: 'The rule to set; left as it is when omitted',
    enum: Object.values(SourcingRuleKindValues),
  })
  @IsOptional()
  @IsIn(Object.values(SourcingRuleKindValues))
  rule?: SourcingRuleKind;

  @ApiPropertyOptional({
    description: 'First day valid (ISO date); left as it is when omitted, null opens the start',
    type: String,
    nullable: true,
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ApiPropertyOptional({
    description: 'Last day valid (ISO date); left as it is when omitted, null opens the end',
    type: String,
    nullable: true,
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validTo?: string | null;
}
