import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsInt, IsISO31661Alpha2, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class UpdateSupplierItemDto {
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

  @ApiPropertyOptional({ description: 'UOM ID for pricing' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({ description: "The least the supplier sells per order, in the item's unit", nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minOrderQuantity?: number | null;

  @ApiPropertyOptional({
    description:
      'Whole days from order to delivery, 0 for the same day; every site that does not set its own follows it; null when unknown',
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
