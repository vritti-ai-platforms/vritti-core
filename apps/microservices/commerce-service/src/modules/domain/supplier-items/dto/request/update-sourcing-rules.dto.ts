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
import { type SourcingRuleKind, SourcingRuleKindValues } from '../entity/sourcing-rule.dto';

export class UpdateSourcingRulesDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  ids: string[];

  // Left as it is when omitted
  @IsOptional()
  @IsIn(Object.values(SourcingRuleKindValues))
  rule?: SourcingRuleKind;

  // Left as it is when omitted; null opens the start
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validFrom?: string | null;

  // Left as it is when omitted; null opens the end
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsDateString({ strict: true })
  validTo?: string | null;
}
