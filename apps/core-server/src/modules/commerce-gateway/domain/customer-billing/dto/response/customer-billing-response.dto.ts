import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  CUSTOMER_BILLING_DOCUMENT_TYPES,
  CUSTOMER_BILLING_PAYMENT_STATUSES,
  type CustomerBillingDocumentType,
  type CustomerBillingPaymentStatus,
} from '../../constants/customer-billing.constants';
import { CustomerBillingSiteResponseDto } from './customer-billing-site-response.dto';

export class CustomerBillingResponseDto {
  @ApiProperty({ description: 'Customer invoice ID' })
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
    enum: CUSTOMER_BILLING_PAYMENT_STATUSES,
  })
  paymentStatus: CustomerBillingPaymentStatus | null;

  @ApiProperty({
    description: "The seller's registration needs an e-invoice reference on it, and it isn't entered yet",
  })
  eInvoicePending: boolean;

  @ApiProperty({
    description: 'INVOICE, or CREDIT_NOTE taking part of an invoice back',
    enum: CUSTOMER_BILLING_DOCUMENT_TYPES,
  })
  documentType: CustomerBillingDocumentType;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The invoice a credit note corrects; null on an invoice',
  })
  correctsInvoiceId: string | null;

  @ApiProperty({ description: "The buyer's party", format: 'uuid' })
  partyId: string;

  @ApiProperty({ description: "The buyer's name as on the invoice" })
  buyerLegalName: string;

  @ApiProperty({ description: 'The order it bills', format: 'uuid' })
  orderId: string;

  @ApiProperty({ description: 'The delivery of the order it bills', format: 'uuid' })
  orderDeliveryId: string;

  @ApiProperty({ description: "Seller's legal entity" })
  legalEntityId: string;

  @ApiPropertyOptional({ description: "Buyer's legal entity; null on a shop sale", nullable: true })
  buyerLegalEntityId: string | null;

  @ApiProperty({ description: 'Site that issued the invoice', type: CustomerBillingSiteResponseDto })
  sellerSite: CustomerBillingSiteResponseDto;

  @ApiPropertyOptional({
    description: 'Site of ours the invoice is addressed to; null on a shop sale',
    type: CustomerBillingSiteResponseDto,
    nullable: true,
  })
  buyerSite: CustomerBillingSiteResponseDto | null;

  @ApiPropertyOptional({
    description: "Seller's tax registration number, as on the invoice; null for a site without one",
    example: '36AAZFP5239K1ZD',
    type: String,
    nullable: true,
  })
  sellerRegistrationNumber: string | null;

  @ApiPropertyOptional({
    description: "Buyer's tax registration number, as on the invoice; null for a customer without one",
    example: '29AAZFP5239K1ZB',
    type: String,
    nullable: true,
  })
  buyerRegistrationNumber: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Taxable value of all lines' })
  subtotal: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax of all lines' })
  taxAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Subtotal plus tax' })
  totalAmount: CurrencyAmountDto;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
