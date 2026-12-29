import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class AddOrgSupplierItemDto {
  @ApiProperty({ description: 'Inventory item ID to link' })
  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Supplier-specific item code' })
  @IsOptional()
  @IsString()
  supplierItemCode?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description: "What the supplier calls the item; purchase orders print it instead of the item's name",
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplierItemName?: string | null;

  @ApiPropertyOptional({
    description: "Country the supplier's item is from (ISO 3166-1 alpha-2), which import duty depends on",
    example: 'DE',
    nullable: true,
  })
  @IsOptional()
  @IsISO31661Alpha2()
  originCountryCode?: string | null;

  @ApiProperty({ description: 'UOM ID for pricing' })
  @IsUUID('7')
  @IsNotEmpty()
  uomId: string;

  @ApiPropertyOptional({ description: "The least the supplier sells per order, in the item's unit", example: 10 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minOrderQuantity?: number;

  @ApiPropertyOptional({
    description:
      'Whole days from order to delivery, 0 for the same day; every site that does not set its own follows it; none when unknown',
    minimum: 0,
    maximum: 365,
    example: 2,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  defaultLeadTimeDays?: number | null;
}
