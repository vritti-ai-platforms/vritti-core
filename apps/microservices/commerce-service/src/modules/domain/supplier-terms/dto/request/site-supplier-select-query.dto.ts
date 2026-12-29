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
  // The purchasing org serving the site that the picker lists the suppliers of, with their terms and prices there
  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The pickers that may list our own sites, never the site itself
class SiteSupplierWithInternalQueryDto extends SiteSupplierOptionsQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

// The suppliers a purchase order can be placed with: active and not blocked in the purchasing organization
export class OrderSiteSuppliersSelectQueryDto extends SiteSupplierWithInternalQueryDto {
  @Equals(SiteSupplierSelectModeValues.ORDER)
  mode: typeof SiteSupplierSelectModeValues.ORDER;
}

// The suppliers an inbound delivery can come from: active and not blocked in the purchasing organization
export class DeliverySiteSuppliersSelectQueryDto extends SiteSupplierWithInternalQueryDto {
  @Equals(SiteSupplierSelectModeValues.DELIVERY)
  mode: typeof SiteSupplierSelectModeValues.DELIVERY;
}

// The outside suppliers goods are received from without an order or with their invoice
export class ReceiptSiteSuppliersSelectQueryDto extends SiteSupplierOptionsQueryDto {
  @Equals(SiteSupplierSelectModeValues.RECEIPT)
  mode: typeof SiteSupplierSelectModeValues.RECEIPT;
}

// The outside suppliers an invoice can be entered for, inactive and blocked ones too
export class InvoiceSiteSuppliersSelectQueryDto extends SiteSupplierOptionsQueryDto {
  @Equals(SiteSupplierSelectModeValues.INVOICE)
  mode: typeof SiteSupplierSelectModeValues.INVOICE;
}

export class PricedSiteSupplierSelectQueryDto extends SiteSupplierWithInternalQueryDto {
  @Equals(SiteSupplierSelectModeValues.PRICED)
  mode: typeof SiteSupplierSelectModeValues.PRICED;

  @IsUUID('7')
  pricedItemId: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

  @IsUUID('7')
  pricedUomId: string;

  // How much is to be ordered, in pricedUomId: each price also says what one unit costs at this quantity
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
