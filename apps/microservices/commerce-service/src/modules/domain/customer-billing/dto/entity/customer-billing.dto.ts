import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CustomerBilling, CustomerBillingDocumentType, CustomerBillingPaymentStatus } from '@/db/schema';

export type CustomerBillingRow = Pick<
  CustomerBilling,
  | 'id'
  | 'legalEntityId'
  | 'siteId'
  | 'buyerLegalEntityId'
  | 'buyerSiteId'
  | 'correctsInvoiceId'
  | 'documentType'
  | 'partyId'
  | 'buyerLegalName'
  | 'orderId'
  | 'orderDeliveryId'
  | 'invoiceNumber'
  | 'invoiceDate'
  | 'dueDate'
  | 'paymentStatus'
  | 'eInvoiceRequired'
  | 'eInvoiceReference'
  | 'sellerRegistrationNumber'
  | 'buyerRegistrationNumber'
  | 'currencyCode'
  | 'subtotal'
  | 'taxAmount'
  | 'totalAmount'
  | 'createdAt'
>;

export class CustomerBillingDto {
  id: string;
  legalEntityId: string;
  siteId: string;
  // The site and legal entity of ours billed; null for a customer
  buyerLegalEntityId: string | null;
  buyerSiteId: string | null;
  correctsInvoiceId: string | null;
  documentType: CustomerBillingDocumentType;
  partyId: string;
  buyerLegalName: string;
  orderId: string;
  orderDeliveryId: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  // Owed by another legal entity; none on a credit note or an invoice within one legal entity
  paymentStatus: CustomerBillingPaymentStatus | null;
  // The seller's registration needs the tax authority's e-invoice reference on it, and it isn't entered yet
  eInvoicePending: boolean;
  // Null where the side is not tax-registered
  sellerRegistrationNumber: string | null;
  buyerRegistrationNumber: string | null;
  subtotal: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  totalAmount: CurrencyAmountDto;
  createdAt: string;

  // Shapes an invoice for the table, its amounts in the invoice currency
  static from(row: CustomerBillingRow): CustomerBillingDto {
    const dto = new CustomerBillingDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.buyerLegalEntityId = row.buyerLegalEntityId;
    dto.buyerSiteId = row.buyerSiteId;
    dto.correctsInvoiceId = row.correctsInvoiceId;
    dto.documentType = row.documentType;
    dto.partyId = row.partyId;
    dto.buyerLegalName = row.buyerLegalName;
    dto.orderId = row.orderId;
    dto.orderDeliveryId = row.orderDeliveryId;
    dto.invoiceNumber = row.invoiceNumber;
    dto.invoiceDate = row.invoiceDate;
    dto.dueDate = row.dueDate;
    dto.paymentStatus = row.paymentStatus;
    dto.eInvoicePending = row.eInvoiceRequired && row.eInvoiceReference === null;
    dto.sellerRegistrationNumber = row.sellerRegistrationNumber;
    dto.buyerRegistrationNumber = row.buyerRegistrationNumber;
    dto.subtotal = CurrencyAmountDto.from(row.subtotal, row.currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, row.currencyCode);
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}
