import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform, Type } from 'class-transformer';
import { Equals, IsBoolean, IsNumber, IsOptional, IsPositive, IsUUID } from 'class-validator';

export const SiteSupplierSelectModeValues = {
  ORDER: 'order',
  DELIVERY: 'delivery',
  RECEIPT: 'receipt',
  INVOICE: 'invoice',
  PRICED: 'priced',
} as const;

class SiteSupplierOptionsQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({
    description:
      'A purchasing organization serving the site; its suppliers are listed with their terms and prices there',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The pickers that may list our own sites, never the site itself
class SiteSupplierWithInternalQueryDto extends SiteSupplierOptionsQueryDto {
  @ApiPropertyOptional({ description: 'Only suppliers that are one of our own sites, never the site itself' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

// The suppliers a purchase order can be placed with: active and not blocked in the purchasing organization
export class OrderSiteSuppliersSelectQueryDto extends SiteSupplierWithInternalQueryDto {
  @ApiProperty({ enum: [SiteSupplierSelectModeValues.ORDER] })
  @Equals(SiteSupplierSelectModeValues.ORDER)
  mode: typeof SiteSupplierSelectModeValues.ORDER;
}

// The suppliers an inbound delivery can come from: active and not blocked in the purchasing organization
export class DeliverySiteSuppliersSelectQueryDto extends SiteSupplierWithInternalQueryDto {
  @ApiProperty({ enum: [SiteSupplierSelectModeValues.DELIVERY] })
  @Equals(SiteSupplierSelectModeValues.DELIVERY)
  mode: typeof SiteSupplierSelectModeValues.DELIVERY;
}

// The outside suppliers goods are received from without an order or with their invoice
export class ReceiptSiteSuppliersSelectQueryDto extends SiteSupplierOptionsQueryDto {
  @ApiProperty({ enum: [SiteSupplierSelectModeValues.RECEIPT] })
  @Equals(SiteSupplierSelectModeValues.RECEIPT)
  mode: typeof SiteSupplierSelectModeValues.RECEIPT;
}

// The outside suppliers an invoice can be entered for, inactive and blocked ones too
export class InvoiceSiteSuppliersSelectQueryDto extends SiteSupplierOptionsQueryDto {
  @ApiProperty({ enum: [SiteSupplierSelectModeValues.INVOICE] })
  @Equals(SiteSupplierSelectModeValues.INVOICE)
  mode: typeof SiteSupplierSelectModeValues.INVOICE;
}

export class PricedSiteSupplierSelectQueryDto extends SiteSupplierWithInternalQueryDto {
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

  @ApiPropertyOptional({ description: 'Only active suppliers' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @ApiPropertyOptional({
    description: "Only the suppliers that supply the item at the site (the site's rules may already)",
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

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
  [SiteSupplierSelectModeValues.ORDER]: OrderSiteSuppliersSelectQueryDto,
  [SiteSupplierSelectModeValues.DELIVERY]: DeliverySiteSuppliersSelectQueryDto,
  [SiteSupplierSelectModeValues.RECEIPT]: ReceiptSiteSuppliersSelectQueryDto,
  [SiteSupplierSelectModeValues.INVOICE]: InvoiceSiteSuppliersSelectQueryDto,
  [SiteSupplierSelectModeValues.PRICED]: PricedSiteSupplierSelectQueryDto,
} as const;
