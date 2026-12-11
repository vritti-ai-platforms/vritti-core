import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SourcingRuleKind, SourcingRuleKindValues } from '../response/sourcing-rule-response.dto';

export class AddSourcingRulesDto {
  @ApiProperty({ type: [String], description: 'Suppliers the site may, should or must not buy the item from' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  supplierIds: string[];

  @ApiProperty({ description: 'The rule to set', enum: Object.values(SourcingRuleKindValues) })
  @IsIn(Object.values(SourcingRuleKindValues))
  rule: SourcingRuleKind;

  @ApiPropertyOptional({ description: 'First day the rules are valid (ISO date); open when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ApiPropertyOptional({ description: 'Last day the rules are valid (ISO date); open when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
