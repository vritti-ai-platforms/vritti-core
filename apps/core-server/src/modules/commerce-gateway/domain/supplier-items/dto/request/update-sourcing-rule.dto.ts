import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional } from 'class-validator';
import { type SourcingRule, SourcingRuleValues } from '../response/sourcing-rule-response.dto';

export class UpdateSourcingRuleDto {
  @ApiProperty({ description: 'What the rule says', enum: Object.values(SourcingRuleValues) })
  @IsIn(Object.values(SourcingRuleValues))
  rule: SourcingRule;

  @ApiPropertyOptional({ description: 'First day the rule holds (ISO date); no start when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @ApiPropertyOptional({ description: 'Last day the rule holds (ISO date); no end when omitted', type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
