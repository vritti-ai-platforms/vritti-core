import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const SUPPLIER_QUOTATION_STATUSES = ['DRAFT', 'POSTED'] as const;
export type SupplierQuotationStatus = (typeof SUPPLIER_QUOTATION_STATUSES)[number];

export class SupplierQuotationResponseDto {
  @ApiProperty({ description: 'Quotation ID' })
  id: string;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Name of the supplier that quoted', example: 'Sun Bright Distributors' })
  supplierName: string;

  @ApiPropertyOptional({ description: 'Purchase that requested it', type: String, nullable: true })
  purchaseId: string | null;

  @ApiPropertyOptional({
    description: 'Number of the purchase that requested it',
    type: String,
    nullable: true,
    example: 'PUR-202611-0042',
  })
  purchaseNumber: string | null;

  @ApiProperty({ description: 'Purchasing organization that owns it' })
  purchasingOrganizationId: string;

  @ApiProperty({ description: "The supplier's quotation reference", example: 'SBD-Q-0411' })
  quotationNumber: string;

  @ApiProperty({ description: 'Date on the quotation' })
  quotationDate: string;

  @ApiProperty({ description: 'Currency every line is priced in (ISO 4217)', example: 'USD' })
  currencyCode: string;

  @ApiProperty({ description: 'First day the quoted prices apply' })
  validFrom: string;

  @ApiPropertyOptional({ description: 'Last day the quoted prices apply', type: String, nullable: true })
  validTo: string | null;

  @ApiPropertyOptional({ description: 'Internal note', type: String, nullable: true })
  note: string | null;

  @ApiProperty({
    description: 'Draft until posted; lines and validity are fixed once posted',
    enum: SUPPLIER_QUOTATION_STATUSES,
  })
  status: SupplierQuotationStatus;

  @ApiPropertyOptional({ description: 'ISO timestamp it was posted; null while a draft', type: String, nullable: true })
  postedAt: string | null;

  @ApiPropertyOptional({ description: 'User who posted it', type: String, nullable: true })
  postedBy: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}

export class SupplierQuotationItemResponseDto {
  @ApiProperty({ description: 'Line ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Unit the price is for' })
  uomId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiPropertyOptional({ description: "Supplier's code for the item", type: String, nullable: true })
  supplierItemCode: string | null;

  @ApiProperty({ description: 'Unit symbol' })
  uomSymbol: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Quoted price' })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'MRP ID', type: String, nullable: true })
  mrpId: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'MRP amount', nullable: true })
  mrp: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Scheme bought quantity', type: Number, nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ description: 'Scheme free quantity', type: Number, nullable: true })
  schemeFreeQty: number | null;
}

export class SupplierQuotationDetailResponseDto extends SupplierQuotationResponseDto {
  @ApiProperty({ type: [SupplierQuotationItemResponseDto] })
  items: SupplierQuotationItemResponseDto[];

  @ApiProperty({
    description:
      'Currencies the purchasing organization orders from the supplier in, which a draft without lines can switch to; empty once the supplier is no longer enrolled',
    type: [String],
    example: ['USD', 'INR'],
  })
  orderCurrencyCodes: string[];

  @ApiProperty({
    description:
      "Whether its lines may quote items the supplier has none for yet (posting adds them), as the organization lets the purchasing organization; otherwise only the supplier's items and units",
  })
  canAddSupplierItems: boolean;

  @ApiProperty({
    description:
      "Whether its lines may record new MRPs (an amount) or only pick one of the item's MRPs, as the organization lets the purchasing organization",
  })
  canAddItemMrps: boolean;
}
