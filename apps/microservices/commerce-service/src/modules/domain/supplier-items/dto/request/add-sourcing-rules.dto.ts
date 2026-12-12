import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SourcingRule, SourcingRuleValues } from '@/db/schema';

export class AddSourcingRulesDto {
  @IsUUID('7')
  inventoryItemId: string;

  // The suppliers the site may or must not buy the item from over the period
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  supplierIds: string[];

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
