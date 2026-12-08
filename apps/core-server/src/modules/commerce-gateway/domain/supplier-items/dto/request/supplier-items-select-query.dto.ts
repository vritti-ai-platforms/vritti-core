import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsOptional, IsUUID } from 'class-validator';

export const SupplierItemSelectModeValues = {
  PRICED: 'priced',
  PLAIN: 'plain',
} as const;

export class PricedSupplierItemsSelectQueryDto extends SelectOptionsQueryDto {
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

export const SUPPLIER_ITEM_SELECT_MODES = {
  [SupplierItemSelectModeValues.PRICED]: PricedSupplierItemsSelectQueryDto,
  [SupplierItemSelectModeValues.PLAIN]: SupplierItemsSelectQueryDto,
} as const;
