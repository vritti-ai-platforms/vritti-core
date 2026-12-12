import { type MoveType, MoveTypeValues } from '@vritti/api-sdk/ordering';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';

// Puts a supplier right before or right after another in the item's order at the site, from a day until a day
export class MoveSourcingRuleDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  anchorSupplierId: string;

  @IsIn(Object.values(MoveTypeValues))
  type: MoveType;

  // null or omitted: no start
  @IsOptional()
  @IsDateString({ strict: true })
  from?: string | null;

  // null or omitted: no end
  @IsOptional()
  @IsDateString({ strict: true })
  until?: string | null;
}
