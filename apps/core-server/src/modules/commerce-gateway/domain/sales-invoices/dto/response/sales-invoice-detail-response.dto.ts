import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  SALES_INVOICE_DOCUMENT_TYPES,
  SALES_INVOICE_PAYMENT_STATUSES,
  SALES_INVOICE_SOURCE_TYPES,
  type SalesInvoiceDocumentType,
  type SalesInvoicePaymentStatus,
  type SalesInvoiceSourceType,
  SETTLEMENT_METHODS,
  type SettlementMethod,
} from '../../constants/sales-invoice.constants';
import { SalesInvoiceSiteResponseDto } from './sales-invoice-site-response.dto';

export class SalesInvoicePlaceOfSupplyResponseDto {
  @ApiProperty({ description: 'Tax jurisdiction ID' })
  id: string;

  @ApiProperty({ description: 'Jurisdiction name', example: 'Karnataka' })
  name: string;

  @ApiPropertyOptional({
    description: 'Region code of the jurisdiction',
    type: String,
    nullable: true,
    example: '29',
  })
  regionCode: string | null;
}

export class SalesInvoiceLineTaxResponseDto {
  @ApiProperty({ description: 'Tax component ID' })
  taxComponentId: string;

  @ApiProperty({ description: 'Component code, as on the invoice', example: 'igst' })
  componentCode: string;

  @ApiProperty({ description: 'Component name, as on the invoice', example: 'IGST' })
  componentName: string;

  @ApiProperty({ description: 'Rate in percent', example: '5' })
  rate: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Value the rate applies to' })
  taxableValue: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax, rounded half up to the currency unit' })
  taxAmount: CurrencyAmountDto;
}

export class SalesInvoiceLineResponseDto {
  @ApiProperty({ description: 'Line ID' })
  id: string;

  @ApiProperty({ description: 'Line number, from 1', example: 1 })
  lineNumber: number;

  @ApiProperty({ type: String, nullable: true, description: 'On a credit note, the invoice line it corrects' })
  correctsLineId: string | null;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Item name, as on the invoice', example: 'Dolo 650' })
  itemName: string;

  @ApiProperty({ description: 'Item SKU, as on the invoice', example: 'dolo-650' })
  itemSku: string;

  @ApiPropertyOptional({
    description: 'Commodity code (HS or a national tariff code), as on the invoice',
    type: String,
    nullable: true,
    example: '30049099',
  })
  commodityCode: string | null;

  @ApiProperty({ description: 'Unit of the line' })
  uomId: string;

  @ApiProperty({ description: 'Unit symbol, as on the invoice', example: 'strip' })
  uomSymbol: string;

  @ApiProperty({ description: 'Quantity in the line unit', example: '3' })
  unitQty: string;

  @ApiProperty({ description: "Quantity in the item's stock unit", example: '30' })
  stockQty: string;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: 'Price of one line unit: taxable value over quantity, rounded half up',
  })
  unitPrice: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Taxable value of the line' })
  taxableValue: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax of the line, all components' })
  taxAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Taxable value plus tax' })
  lineTotal: CurrencyAmountDto;

  @ApiProperty({ description: 'Tax class that taxed the line' })
  taxClassId: string;

  @ApiProperty({ type: [SalesInvoiceLineTaxResponseDto], description: 'Tax per component' })
  taxes: SalesInvoiceLineTaxResponseDto[];
}

export class SalesInvoicePaymentTermResponseDto {
  @ApiProperty({ description: 'Payment term ID' })
  id: string;

  @ApiProperty({ description: 'Payment term name', example: 'Net 30' })
  name: string;
}

export class SalesInvoicePaymentResponseDto {
  @ApiProperty({ description: 'Date the invoice falls due (YYYY-MM-DD)', example: '2027-01-14' })
  dueDate: string;

  @ApiProperty({ type: SalesInvoicePaymentTermResponseDto })
  paymentTerm: SalesInvoicePaymentTermResponseDto;

  @ApiProperty({ description: 'Whether it is paid', enum: SALES_INVOICE_PAYMENT_STATUSES })
  status: SalesInvoicePaymentStatus;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Its total less its credit notes and payments' })
  outstanding: CurrencyAmountDto;
}

export class SalesInvoiceRefResponseDto {
  @ApiProperty({ description: 'Sales invoice ID' })
  id: string;

  @ApiProperty({ description: 'Invoice number', example: 'ST/26-27/00001' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Invoice date (YYYY-MM-DD)', example: '2026-12-15' })
  invoiceDate: string;
}

export class SalesCreditNoteSummaryResponseDto {
  @ApiProperty({ description: 'Credit note ID' })
  id: string;

  @ApiProperty({ description: 'Credit note number', example: 'CN/26-27/00001' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Credit note date (YYYY-MM-DD)', example: '2026-12-16' })
  invoiceDate: string;

  @ApiProperty({ description: 'Document it was raised for', enum: SALES_INVOICE_SOURCE_TYPES })
  sourceType: SalesInvoiceSourceType;

  @ApiProperty({ description: 'ID of the source document' })
  sourceId: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Credited, tax included' })
  totalAmount: CurrencyAmountDto;
}

export class SalesInvoiceSettlementResponseDto {
  @ApiProperty({ description: 'Payment ID' })
  id: string;

  @ApiProperty({ type: CurrencyAmountDto })
  amount: CurrencyAmountDto;

  @ApiProperty({ description: 'Date paid (YYYY-MM-DD)', example: '2026-12-16' })
  paymentDate: string;

  @ApiProperty({ enum: SETTLEMENT_METHODS })
  method: SettlementMethod;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'UTR 412345678901' })
  reference: string | null;

  @ApiProperty({ description: 'User who recorded it' })
  createdBy: string;

  @ApiProperty({ description: 'ISO timestamp it was recorded' })
  createdAt: string;
}

export class SalesInvoiceDetailResponseDto {
  @ApiProperty({ description: 'Sales invoice ID' })
  id: string;

  @ApiProperty({ description: "Seller's legal entity" })
  legalEntityId: string;

  @ApiProperty({ description: 'Site that issued the invoice', type: SalesInvoiceSiteResponseDto })
  sellerSite: SalesInvoiceSiteResponseDto;

  @ApiProperty({ description: "Buyer's legal entity" })
  buyerLegalEntityId: string;

  @ApiProperty({ description: 'Site the invoice is addressed to', type: SalesInvoiceSiteResponseDto })
  buyerSite: SalesInvoiceSiteResponseDto;

  @ApiProperty({
    description: 'INVOICE, or CREDIT_NOTE taking part of an invoice back',
    enum: SALES_INVOICE_DOCUMENT_TYPES,
  })
  documentType: SalesInvoiceDocumentType;

  @ApiProperty({ description: 'Document it was raised for', enum: SALES_INVOICE_SOURCE_TYPES })
  sourceType: SalesInvoiceSourceType;

  @ApiProperty({ description: 'ID of the source document' })
  sourceId: string;

  @ApiProperty({
    type: SalesInvoiceRefResponseDto,
    nullable: true,
    description: 'The invoice a credit note corrects; null on an invoice',
  })
  correctsInvoice: SalesInvoiceRefResponseDto | null;

  @ApiProperty({ description: 'Invoice number, unique per seller registration', example: 'ST/26-27/00001' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Invoice date (YYYY-MM-DD)', example: '2026-12-15' })
  invoiceDate: string;

  @ApiProperty({
    type: SalesInvoicePaymentResponseDto,
    nullable: true,
    description: 'When an invoice to another of our legal entities falls due and on what term; null within one',
  })
  payment: SalesInvoicePaymentResponseDto | null;

  @ApiProperty({ description: "Seller's tax registration ID" })
  sellerRegistrationId: string;

  @ApiProperty({ description: "Seller's tax registration number, as on the invoice", example: '36AAZFP5239K1ZD' })
  sellerRegistrationNumber: string;

  @ApiProperty({ description: "Seller's legal name, as on the invoice" })
  sellerLegalName: string;

  @ApiPropertyOptional({
    description: "Seller's address, as on the invoice",
    type: AddressDto,
    nullable: true,
  })
  sellerAddress: AddressDto | null;

  @ApiProperty({ description: "Buyer's tax registration ID" })
  buyerRegistrationId: string;

  @ApiProperty({ description: "Buyer's tax registration number, as on the invoice", example: '29AAZFP5239K1ZB' })
  buyerRegistrationNumber: string;

  @ApiProperty({ description: "Buyer's legal name, as on the invoice" })
  buyerLegalName: string;

  @ApiPropertyOptional({
    description: "Buyer's address, as on the invoice",
    type: AddressDto,
    nullable: true,
  })
  buyerAddress: AddressDto | null;

  @ApiPropertyOptional({
    description: "Place of supply: the buyer registration's jurisdiction",
    type: SalesInvoicePlaceOfSupplyResponseDto,
    nullable: true,
  })
  placeOfSupply: SalesInvoicePlaceOfSupplyResponseDto | null;

  @ApiProperty({ description: 'Invoice currency', example: 'INR' })
  currencyCode: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Taxable value of all lines' })
  subtotal: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax of all lines' })
  taxAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Subtotal plus tax' })
  totalAmount: CurrencyAmountDto;

  @ApiProperty({ description: "The seller's registration needs the tax authority's e-invoice reference on it" })
  eInvoiceRequired: boolean;

  @ApiPropertyOptional({ description: 'E-invoice reference number, once registered', type: String, nullable: true })
  eInvoiceReference: string | null;

  @ApiPropertyOptional({ description: 'E-invoice acknowledgement number', type: String, nullable: true })
  eInvoiceAckNumber: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp of the e-invoice acknowledgement', type: String, nullable: true })
  eInvoiceAckDate: string | null;

  @ApiPropertyOptional({ description: 'User who raised the invoice', type: String, nullable: true })
  createdBy: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ type: [SalesInvoiceLineResponseDto] })
  lines: SalesInvoiceLineResponseDto[];

  @ApiProperty({ type: [SalesInvoiceLineTaxResponseDto], description: 'Tax totalled per component and rate' })
  taxSummary: SalesInvoiceLineTaxResponseDto[];

  @ApiProperty({
    type: [SalesCreditNoteSummaryResponseDto],
    description: 'Credit notes raised on the invoice, oldest first',
  })
  creditNotes: SalesCreditNoteSummaryResponseDto[];

  @ApiProperty({
    type: [SalesInvoiceSettlementResponseDto],
    description: 'Payments recorded against the invoice, oldest first',
  })
  settlements: SalesInvoiceSettlementResponseDto[];
}

export type UnnamedSalesInvoiceDetail = Omit<SalesInvoiceDetailResponseDto, 'sellerSite' | 'buyerSite'> & {
  siteId: string;
  buyerSiteId: string;
};

export class LeSalesInvoiceDetailResponseDto extends SalesInvoiceDetailResponseDto {
  @ApiProperty({ description: 'The legal entity raised it; false for one another legal entity raised to it' })
  issuedHere: boolean;
}

export type UnnamedLeSalesInvoiceDetail = UnnamedSalesInvoiceDetail & { issuedHere: boolean };
