import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SourcingRule, SourcingRuleValues } from '../response/sourcing-rule-response.dto';

export class AddSourcingRulesDto {
  @ApiProperty({ type: [String], description: 'Suppliers the site may or must not buy the item from over the period' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  supplierIds: string[];

  @ApiProperty({
    description: 'ALLOWED puts a supplier new to the order last; BLOCKED takes it out of the order',
    enum: Object.values(SourcingRuleValues),
  })
  @IsIn(Object.values(SourcingRuleValues))
  rule: SourcingRule;

  @ApiPropertyOptional({ description: 'First day the rules hold (ISO date); no start when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ApiPropertyOptional({ description: 'Last day the rules hold (ISO date); no end when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
