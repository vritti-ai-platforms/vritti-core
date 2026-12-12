import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsOptional, IsUUID } from 'class-validator';

export const SupplierItemSelectModeValues = {
  PRICED: 'priced',
  PLAIN: 'plain',
  QUOTATION: 'quotation',
} as const;

export class PricedSupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierItemSelectModeValues.PRICED)
  mode: typeof SupplierItemSelectModeValues.PRICED;

  @IsOptional()
  @IsUUID('7')
  supplierId?: string;

  @IsOptional()
  @IsUUID('7')
  purchaseOrderId?: string;

  // The purchasing org the items are priced in before an order exists; an order prices in its own
  @IsOptional()
  @IsUUID('7')
  purchasingOrganizationId?: string;

  @IsOptional()
  @IsUUID('7')
  excludeOnGoodsReceiptId?: string;
}

export class SupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierItemSelectModeValues.PLAIN)
  mode: typeof SupplierItemSelectModeValues.PLAIN;

  @IsUUID('7')
  supplierId: string;
}

export class QuotationSupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierItemSelectModeValues.QUOTATION)
  mode: typeof SupplierItemSelectModeValues.QUOTATION;

  @IsUUID('7')
  quotationId: string;
}

export const SUPPLIER_ITEM_SELECT_MODES = {
  [SupplierItemSelectModeValues.PRICED]: PricedSupplierItemsSelectQueryDto,
  [SupplierItemSelectModeValues.PLAIN]: SupplierItemsSelectQueryDto,
  [SupplierItemSelectModeValues.QUOTATION]: QuotationSupplierItemsSelectQueryDto,
} as const;
