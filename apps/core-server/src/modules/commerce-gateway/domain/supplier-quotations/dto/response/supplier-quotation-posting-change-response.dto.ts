import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const SupplierQuotationPostingChangeKindValues = {
  SUPPLIER_ITEM_CREATED: 'SUPPLIER_ITEM_CREATED',
  SUPPLIER_ITEM_CODE_SET: 'SUPPLIER_ITEM_CODE_SET',
  MRP_CREATED: 'MRP_CREATED',
  PRICE_SET: 'PRICE_SET',
} as const;
export type SupplierQuotationPostingChangeKind =
  (typeof SupplierQuotationPostingChangeKindValues)[keyof typeof SupplierQuotationPostingChangeKindValues];

export class SupplierQuotationPostingChangeResponseDto {
  @ApiProperty({ description: 'Posting change ID', format: 'uuid' })
  id: string;

  @ApiProperty({
    description: 'What the posting did: wrote a price, added a supplier item, changed its code or recorded an MRP',
    enum: Object.values(SupplierQuotationPostingChangeKindValues),
  })
  kind: SupplierQuotationPostingChangeKind;

  @ApiProperty({ description: 'Inventory item name', example: 'Cocoa Powder' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Unit symbol', example: 'pack' })
  uomSymbol: string;

  @ApiPropertyOptional({
    description: 'Site a price was written for; null for a price for every site and for the other kinds',
    format: 'uuid',
    nullable: true,
  })
  siteId: string | null;

  @ApiPropertyOptional({ description: 'Site name', nullable: true, example: 'Hyderabad Store' })
  siteName: string | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: "The price's MRP, or the MRP recorded",
    nullable: true,
  })
  mrp: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Supplier code before the posting changed it', nullable: true })
  previousSupplierItemCode: string | null;

  @ApiPropertyOptional({ description: 'Supplier code the posting set or gave the item it added', nullable: true })
  supplierItemCode: string | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Price in force there before, which the posting replaced; null when there was none',
    nullable: true,
  })
  previousPrice: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Price the posting wrote', nullable: true })
  price: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description: 'How far the price moved from the one it replaced, in percent; null without one in the same currency',
    nullable: true,
    example: 2.5,
  })
  priceChangePercent: number | null;
}
