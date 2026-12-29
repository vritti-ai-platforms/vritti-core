import { Trim } from '@vritti/api-sdk/decorators';
import { IsInt, IsISO31661Alpha2, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class UpdateSupplierItemDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  supplierItemId: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierItemCode?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplierItemName?: string | null;

  @IsOptional()
  @IsISO31661Alpha2()
  originCountryCode?: string | null;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  // The least the supplier sells per order, in the item's unit
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minOrderQuantity?: number | null;

  // Days from order to delivery; every site of the item that does not set its own follows it; null when unknown
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  defaultLeadTimeDays?: number | null;
}
