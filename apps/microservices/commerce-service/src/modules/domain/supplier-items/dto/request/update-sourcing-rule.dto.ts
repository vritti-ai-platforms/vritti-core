import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SourcingRule, SourcingRuleValues } from '@/db/schema';

export class UpdateSourcingRuleDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  id: string;

  @IsIn(Object.values(SourcingRuleValues))
  rule: SourcingRule;

  // null or omitted: no start
  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  // null or omitted: no end
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
