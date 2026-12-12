import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsOptional, IsUUID } from 'class-validator';

export const SupplierItemSelectModeValues = {
  PRICED: 'priced',
  PLAIN: 'plain',
  QUOTATION: 'quotation',
} as const;

export class PricedSupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description:
      'The purchasing organization the items are priced in before an order exists; an order prices in its own',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingOrganizationId?: string;

  @ApiProperty({ enum: [SupplierItemSelectModeValues.PRICED] })
  @Equals(SupplierItemSelectModeValues.PRICED)
  mode: typeof SupplierItemSelectModeValues.PRICED;

  @ApiPropertyOptional({ description: 'Restrict options to items linked to this supplier' })
  @IsOptional()
  @IsUUID('7')
  supplierId?: string;

  @ApiPropertyOptional({
    description:
      'Items orderable on this purchase order: set up at its site, priced as of its order date, not already on it',
  })
  @IsOptional()
  @IsUUID('7')
  purchaseOrderId?: string;

  @ApiPropertyOptional({ description: 'Exclude items already on this goods receipt' })
  @IsOptional()
  @IsUUID('7')
  excludeOnGoodsReceiptId?: string;
}

export class SupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierItemSelectModeValues.PLAIN] })
  @Equals(SupplierItemSelectModeValues.PLAIN)
  mode: typeof SupplierItemSelectModeValues.PLAIN;

  @ApiProperty({ description: 'The supplier whose items are listed' })
  @IsUUID('7')
  supplierId: string;
}

export class QuotationSupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierItemSelectModeValues.QUOTATION] })
  @Equals(SupplierItemSelectModeValues.QUOTATION)
  mode: typeof SupplierItemSelectModeValues.QUOTATION;

  @ApiProperty({
    description:
      "The quotation lines are added to: lists its supplier's items and units it can take another line for — all while its purchasing organization may quote new MRPs, else those it doesn't yet quote with no MRP and every MRP the item has in that unit",
  })
  @IsUUID('7')
  quotationId: string;
}

export const SUPPLIER_ITEM_SELECT_MODES = {
  [SupplierItemSelectModeValues.PRICED]: PricedSupplierItemsSelectQueryDto,
  [SupplierItemSelectModeValues.PLAIN]: SupplierItemsSelectQueryDto,
  [SupplierItemSelectModeValues.QUOTATION]: QuotationSupplierItemsSelectQueryDto,
} as const;
