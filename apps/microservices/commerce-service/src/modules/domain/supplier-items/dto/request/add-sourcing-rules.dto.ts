import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SourcingRuleKind, SourcingRuleKindValues } from '../entity/sourcing-rule.dto';

export class AddSourcingRulesDto {
  @IsUUID('7')
  inventoryItemId: string;

  // The suppliers the site may, should or must not buy the item from
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  supplierIds: string[];

  @IsIn(Object.values(SourcingRuleKindValues))
  rule: SourcingRuleKind;

  @IsOptional()
  @IsDateString({ strict: true })
  validFrom?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string | null;
}
