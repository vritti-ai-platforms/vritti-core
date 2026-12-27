import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  CUSTOMER_BILLING_DOCUMENT_TYPES,
  CUSTOMER_BILLING_LINE_TYPES,
  CUSTOMER_BILLING_PAYMENT_STATUSES,
  type CustomerBillingDocumentType,
  type CustomerBillingLineType,
  type CustomerBillingPaymentStatus,
  SETTLEMENT_METHODS,
  type SettlementMethod,
} from '../../constants/customer-billing.constants';
import { CustomerBillingSiteResponseDto } from './customer-billing-site-response.dto';

export class CustomerBillingPlaceOfSupplyResponseDto {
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

export class CustomerBillingLineTaxResponseDto {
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

export class CustomerBillingLineResponseDto {
  @ApiProperty({ description: 'Line ID' })
  id: string;

  @ApiProperty({ description: 'Line number, from 1', example: 1 })
  lineNumber: number;

  @ApiProperty({ type: String, nullable: true, description: 'On a credit note, the invoice line it corrects' })
  correctsLineId: string | null;

  @ApiProperty({
    description: 'ITEM, a line of the order; or CHARGE, a delivery or service charge or a discount',
    enum: CUSTOMER_BILLING_LINE_TYPES,
  })
  lineType: CustomerBillingLineType;

  @ApiPropertyOptional({ description: 'The order line it bills; null on a charge', type: String, nullable: true })
  orderItemId: string | null;

  @ApiPropertyOptional({
    description: "The stocked item on a B2B order's line; null on a shop order's line and on a charge",
    type: String,
    nullable: true,
  })
  inventoryItemId: string | null;

  @ApiProperty({ description: 'Item name, as on the invoice', example: 'Dolo 650' })
  itemName: string;

  @ApiPropertyOptional({
    description: 'Item code, as on the invoice',
    example: 'dolo-650',
    type: String,
    nullable: true,
  })
  itemSku: string | null;

  @ApiPropertyOptional({
    description: 'Commodity code (HS or a national tariff code), as on the invoice',
    type: String,
    nullable: true,
    example: '30049099',
  })
  commodityCode: string | null;

  @ApiPropertyOptional({ description: "Unit of a B2B order's line", type: String, nullable: true })
  uomId: string | null;

  @ApiPropertyOptional({
    description: 'Unit symbol, as on the invoice',
    example: 'strip',
    type: String,
    nullable: true,
  })
  uomSymbol: string | null;

  @ApiProperty({ description: 'Quantity in the line unit', example: '3' })
  unitQty: string;

  @ApiPropertyOptional({
    description: "Quantity in the item's stock unit",
    example: '30',
    type: String,
    nullable: true,
  })
  stockQty: string | null;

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

  @ApiPropertyOptional({ description: "Tax class that taxed a B2B order's line", type: String, nullable: true })
  taxClassId: string | null;

  @ApiProperty({ type: [CustomerBillingLineTaxResponseDto], description: 'Tax per component' })
  taxes: CustomerBillingLineTaxResponseDto[];
}

export class CustomerBillingPaymentTermResponseDto {
  @ApiProperty({ description: 'Payment term ID' })
  id: string;

  @ApiProperty({ description: 'Payment term name', example: 'Net 30' })
  name: string;
}

export class CustomerBillingPaymentResponseDto {
  @ApiProperty({ description: 'Date the invoice falls due (YYYY-MM-DD)', example: '2027-01-14' })
  dueDate: string;

  @ApiProperty({ type: CustomerBillingPaymentTermResponseDto })
  paymentTerm: CustomerBillingPaymentTermResponseDto;

  @ApiProperty({ description: 'Whether it is paid', enum: CUSTOMER_BILLING_PAYMENT_STATUSES })
  status: CustomerBillingPaymentStatus;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Its total less its credit notes and payments' })
  outstanding: CurrencyAmountDto;
}

export class CustomerBillingRefResponseDto {
  @ApiProperty({ description: 'Customer invoice ID' })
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

  @ApiProperty({ description: 'The outbound delivery it was raised for', format: 'uuid' })
  outboundDeliveryId: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Credited, tax included' })
  totalAmount: CurrencyAmountDto;
}

export class CustomerBillingSettlementResponseDto {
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

export class CustomerBillingSourceResponseDto {
  @ApiProperty({ description: 'Number of the delivery billed', example: 'DLV-00007' })
  deliveryNumber: string;

  @ApiProperty({ description: 'Numbers of the orders it carried; empty for stock sent against POs', type: [String] })
  orderNumbers: string[];
}

export class CustomerBillingDetailResponseDto {
  @ApiProperty({ description: 'Customer invoice ID' })
  id: string;

  @ApiProperty({ description: "Seller's legal entity" })
  legalEntityId: string;

  @ApiProperty({ description: 'Site that issued the invoice', type: CustomerBillingSiteResponseDto })
  sellerSite: CustomerBillingSiteResponseDto;

  @ApiPropertyOptional({ description: "Buyer's legal entity; null on a shop sale", nullable: true })
  buyerLegalEntityId: string | null;

  @ApiPropertyOptional({
    description: 'Site of ours the invoice is addressed to; null on a shop sale',
    type: CustomerBillingSiteResponseDto,
    nullable: true,
  })
  buyerSite: CustomerBillingSiteResponseDto | null;

  @ApiProperty({
    description: 'INVOICE, or CREDIT_NOTE taking part of an invoice back',
    enum: CUSTOMER_BILLING_DOCUMENT_TYPES,
  })
  documentType: CustomerBillingDocumentType;

  @ApiProperty({ description: "The buyer's party", format: 'uuid' })
  partyId: string;

  @ApiProperty({ description: 'The outbound delivery it bills', format: 'uuid' })
  outboundDeliveryId: string;

  @ApiPropertyOptional({
    type: CustomerBillingSourceResponseDto,
    description:
      "Numbers of the delivery billed and the orders it carried; null where the viewer can't read the seller's deliveries",
    nullable: true,
  })
  source: CustomerBillingSourceResponseDto | null;

  @ApiProperty({
    type: CustomerBillingRefResponseDto,
    nullable: true,
    description: 'The invoice a credit note corrects; null on an invoice',
  })
  correctsInvoice: CustomerBillingRefResponseDto | null;

  @ApiProperty({ description: 'Invoice number, unique per seller registration', example: 'ST/26-27/00001' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Invoice date (YYYY-MM-DD)', example: '2026-12-15' })
  invoiceDate: string;

  @ApiProperty({
    type: CustomerBillingPaymentResponseDto,
    nullable: true,
    description: 'When an invoice to another of our legal entities falls due and on what term; null within one',
  })
  payment: CustomerBillingPaymentResponseDto | null;

  @ApiPropertyOptional({
    description: "Seller's tax registration ID; null where that side is not registered",
    nullable: true,
  })
  sellerRegistrationId: string | null;

  @ApiPropertyOptional({
    description: "Seller's tax registration number, as on the invoice; null where that side is not registered",
    example: '36AAZFP5239K1ZD',
    nullable: true,
  })
  sellerRegistrationNumber: string | null;

  @ApiProperty({ description: "Seller's legal name, as on the invoice" })
  sellerLegalName: string;

  @ApiPropertyOptional({
    description: "Seller's address, as on the invoice",
    type: AddressDto,
    nullable: true,
  })
  sellerAddress: AddressDto | null;

  @ApiPropertyOptional({
    description: "Buyer's tax registration ID; null where that side is not registered",
    nullable: true,
  })
  buyerRegistrationId: string | null;

  @ApiPropertyOptional({
    description: "Buyer's tax registration number, as on the invoice; null where that side is not registered",
    example: '29AAZFP5239K1ZB',
    nullable: true,
  })
  buyerRegistrationNumber: string | null;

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
    type: CustomerBillingPlaceOfSupplyResponseDto,
    nullable: true,
  })
  placeOfSupply: CustomerBillingPlaceOfSupplyResponseDto | null;

  @ApiProperty({ description: 'Invoice currency', example: 'INR' })
  currencyCode: string;

  @ApiProperty({
    description:
      "What the document's currency is worth in the currency of its legal entity, as two whole numbers; 1 to 1 when they are the same",
    type: () => ExchangeRatioDto,
  })
  exchangeRate: ExchangeRatioDto;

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

  @ApiProperty({ type: [CustomerBillingLineResponseDto] })
  lines: CustomerBillingLineResponseDto[];

  @ApiProperty({ type: [CustomerBillingLineTaxResponseDto], description: 'Tax totalled per component and rate' })
  taxSummary: CustomerBillingLineTaxResponseDto[];

  @ApiProperty({
    type: [SalesCreditNoteSummaryResponseDto],
    description: 'Credit notes raised on the invoice, oldest first',
  })
  creditNotes: SalesCreditNoteSummaryResponseDto[];

  @ApiProperty({
    type: [CustomerBillingSettlementResponseDto],
    description: 'Payments recorded against the invoice, oldest first',
  })
  settlements: CustomerBillingSettlementResponseDto[];
}

export type UnnamedCustomerBillingDetail = Omit<CustomerBillingDetailResponseDto, 'sellerSite' | 'buyerSite'> & {
  siteId: string;
  buyerSiteId: string | null;
};

export class LeCustomerBillingDetailResponseDto extends CustomerBillingDetailResponseDto {
  @ApiProperty({ description: 'The legal entity raised it; false for one another legal entity raised to it' })
  issuedHere: boolean;
}

export type UnnamedLeCustomerBillingDetail = UnnamedCustomerBillingDetail & { issuedHere: boolean };
