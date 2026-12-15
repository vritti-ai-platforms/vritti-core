import { IsDateString, IsNumber, IsOptional, IsPositive, IsUUID, Matches } from 'class-validator';

export class AddStockTransferItemDto {
  // The transfer
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  inventoryItemId: string;

  // A unit the item can use exactly
  @IsUUID('7')
  uomId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  unitQty: number;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string | null;
}
