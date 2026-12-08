import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsOptional, IsUUID } from 'class-validator';

export const SupplierItemSelectModeValues = {
  PRICED: 'priced',
  PLAIN: 'plain',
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

export const SUPPLIER_ITEM_SELECT_MODES = {
  [SupplierItemSelectModeValues.PRICED]: PricedSupplierItemsSelectQueryDto,
  [SupplierItemSelectModeValues.PLAIN]: SupplierItemsSelectQueryDto,
} as const;
