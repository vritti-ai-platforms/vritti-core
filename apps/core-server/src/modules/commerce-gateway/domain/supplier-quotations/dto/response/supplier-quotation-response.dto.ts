import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type QuotationLineProblemCode,
  QuotationLineProblemCodeValues,
} from './quotation-posting-options-response.dto';

export const SUPPLIER_QUOTATION_STATUSES = ['DRAFT', 'POSTED'] as const;
export type SupplierQuotationStatus = (typeof SUPPLIER_QUOTATION_STATUSES)[number];

import { PriceScaleResponseDto } from '../../../supplier-item-prices/dto/response/supplier-item-price-response.dto';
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

export class QuotationLineProblemSiteResponseDto {
  @ApiProperty({ description: 'Site ID', format: 'uuid' })
  siteId: string;

  @ApiProperty({ description: 'Site name', example: 'Main Warehouse' })
  siteName: string;
}

export class QuotationLineProblemResponseDto {
  @ApiProperty({
    description:
      'What stops the line: its unit, its supplier item or its MRP stop any posting; a price starting the same day stops posting where that price is',
    enum: Object.values(QuotationLineProblemCodeValues),
  })
  code: QuotationLineProblemCode;

  @ApiProperty({
    description: 'The problem in a sentence',
    example: 'A price for every site already starts 10 Dec 2026.',
  })
  message: string;

  @ApiProperty({
    description: 'The sites already priced from the same day; empty for every other problem',
    type: [QuotationLineProblemSiteResponseDto],
  })
  sites: QuotationLineProblemSiteResponseDto[];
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

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiPropertyOptional({
    description: "The item's recorded MRP equal to the quoted one; null when it has none yet or the line quotes no MRP",
    type: String,
    nullable: true,
  })
  mrpId: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Quoted MRP', nullable: true })
  mrp: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Scheme bought quantity', type: Number, nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ description: 'Scheme free quantity', type: Number, nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({
    type: () => [PriceScaleResponseDto],
    description: "The quoted price's quantity breaks, lowest quantity first; empty when it has none",
  })
  scales: PriceScaleResponseDto[];

  @ApiProperty({
    description: "What stops the line being posted; empty when nothing does or it's posted",
    type: () => [QuotationLineProblemResponseDto],
  })
  problems: QuotationLineProblemResponseDto[];
}

export class SupplierQuotationPostedSiteResponseDto {
  @ApiProperty({ description: 'Site ID', format: 'uuid' })
  siteId: string;

  @ApiProperty({ description: 'Site name', example: 'Main Warehouse' })
  siteName: string;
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

  @ApiProperty({ description: 'How many lines have a problem stopping them being posted somewhere' })
  problemLineCount: number;

  @ApiProperty({
    description: "Sites the posted quotation's prices are for; empty when they're for every site or it isn't posted",
    type: [SupplierQuotationPostedSiteResponseDto],
  })
  postedSites: SupplierQuotationPostedSiteResponseDto[];
}
