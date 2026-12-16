import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  SALES_INVOICE_DOCUMENT_TYPES,
  SALES_INVOICE_PAYMENT_STATUSES,
  SALES_INVOICE_SOURCE_TYPES,
  type SalesInvoiceDocumentType,
  type SalesInvoicePaymentStatus,
  type SalesInvoiceSourceType,
} from '../../constants/sales-invoice.constants';
import { SalesInvoiceSiteResponseDto } from './sales-invoice-site-response.dto';

export class SalesInvoiceResponseDto {
  @ApiProperty({ description: 'Sales invoice ID' })
  id: string;

  @ApiProperty({ description: 'Invoice number, unique per seller registration', example: 'ST/26-27/00001' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Invoice date (YYYY-MM-DD)', example: '2026-12-15' })
  invoiceDate: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Date an invoice to another of our legal entities falls due (YYYY-MM-DD); null within one',
    example: '2027-01-14',
  })
  dueDate: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Whether another of our legal entities has paid it; null on a credit note or an invoice within one',
    enum: SALES_INVOICE_PAYMENT_STATUSES,
  })
  paymentStatus: SalesInvoicePaymentStatus | null;

  @ApiProperty({
    description: "The seller's registration needs an e-invoice reference on it, and it isn't entered yet",
  })
  eInvoicePending: boolean;

  @ApiProperty({
    description: 'INVOICE, or CREDIT_NOTE taking part of an invoice back',
    enum: SALES_INVOICE_DOCUMENT_TYPES,
  })
  documentType: SalesInvoiceDocumentType;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The invoice a credit note corrects; null on an invoice',
  })
  correctsInvoiceId: string | null;

  @ApiProperty({
    description:
      'Document it was raised for: an issue (invoice, or credit note on reversing it) or a receipt (credit note on a write-off)',
    enum: SALES_INVOICE_SOURCE_TYPES,
  })
  sourceType: SalesInvoiceSourceType;

  @ApiProperty({ description: 'ID of the source document' })
  sourceId: string;

  @ApiProperty({ description: "Seller's legal entity" })
  legalEntityId: string;

  @ApiProperty({ description: "Buyer's legal entity" })
  buyerLegalEntityId: string;

  @ApiProperty({ description: 'Site that issued the invoice', type: SalesInvoiceSiteResponseDto })
  sellerSite: SalesInvoiceSiteResponseDto;

  @ApiProperty({ description: 'Site the invoice is addressed to', type: SalesInvoiceSiteResponseDto })
  buyerSite: SalesInvoiceSiteResponseDto;

  @ApiProperty({ description: "Seller's tax registration number, as on the invoice", example: '36AAZFP5239K1ZD' })
  sellerRegistrationNumber: string;

  @ApiProperty({ description: "Buyer's tax registration number, as on the invoice", example: '29AAZFP5239K1ZB' })
  buyerRegistrationNumber: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Taxable value of all lines' })
  subtotal: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax of all lines' })
  taxAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Subtotal plus tax' })
  totalAmount: CurrencyAmountDto;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
