import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform, Type } from 'class-transformer';
import { Equals, IsArray, IsBoolean, IsNumber, IsOptional, IsPositive, IsUUID } from 'class-validator';

export const SiteSupplierSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
} as const;

class SiteSupplierSelectFiltersDto extends SelectOptionsQueryDto {
  @ApiProperty({
    description:
      'A purchasing organization serving the site; its suppliers are listed with their terms and prices there',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiPropertyOptional({ description: "Only suppliers active supplier-wide and in the site's purchasing organization" })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @ApiPropertyOptional({
    type: [String],
    description:
      "Marks the suppliers set up for any of these inventory items (comma-separated); onlySupplying or the site's rules keep only them",
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  supplyingInventoryItemIds?: string[];

  @ApiPropertyOptional({
    description:
      "With supplyingInventoryItemIds, only the suppliers that supply the item at the site (the site's rules may already)",
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

  @ApiPropertyOptional({
    description:
      "Marks, and where the site's rules require it keeps, the suppliers set up for this purchase's items still to allocate",
  })
  @IsOptional()
  @IsUUID('7')
  forPurchaseId?: string;
}

export class SiteSupplierSelectQueryDto extends SiteSupplierSelectFiltersDto {
  @ApiProperty({ enum: [SiteSupplierSelectModeValues.PLAIN] })
  @Equals(SiteSupplierSelectModeValues.PLAIN)
  mode: typeof SiteSupplierSelectModeValues.PLAIN;

  @ApiPropertyOptional({
    description: 'Only internal suppliers — other sites of ours, which supply by stock transfer; never the site itself',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

export class PricedSiteSupplierSelectQueryDto extends SiteSupplierSelectFiltersDto {
  @ApiProperty({
    enum: [SiteSupplierSelectModeValues.PRICED],
  })
  @Equals(SiteSupplierSelectModeValues.PRICED)
  mode: typeof SiteSupplierSelectModeValues.PRICED;

  @ApiProperty({
    description:
      "The inventory item priced: itemPrice is each supplier's price today for it in pricedUomId in the site's purchasing organization, null when it has none in that unit",
  })
  @IsUUID('7')
  pricedItemId: string;

  @ApiProperty({ description: 'The unit pricedItemId is priced in' })
  @IsUUID('7')
  pricedUomId: string;

  @ApiPropertyOptional({
    description:
      "How much is to be ordered, in pricedUomId: itemPrice.quantityUnitPrice is then what one unit costs at this quantity, by the price's quantity breaks",
    example: 250,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  pricedQuantity?: number;
}

export const SITE_SUPPLIER_SELECT_MODES = {
  [SiteSupplierSelectModeValues.PLAIN]: SiteSupplierSelectQueryDto,
  [SiteSupplierSelectModeValues.PRICED]: PricedSiteSupplierSelectQueryDto,
} as const;
