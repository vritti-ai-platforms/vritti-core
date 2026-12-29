import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsInt,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AddSupplierItemDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  inventoryItemId: string;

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

  @IsUUID('7')
  @IsNotEmpty()
  uomId: string;

  // The least the supplier sells per order, in the item's unit
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minOrderQuantity?: number;

  // Days from order to delivery; every purchasing org without its own follows it; none when unknown
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  defaultLeadTimeDays?: number | null;
}
