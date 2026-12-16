import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  SalesInvoice,
  SalesInvoiceDocumentType,
  SalesInvoicePaymentStatus,
  SalesInvoiceSourceType,
} from '@/db/schema';

export type SalesInvoiceRow = Pick<
  SalesInvoice,
  | 'id'
  | 'legalEntityId'
  | 'siteId'
  | 'buyerLegalEntityId'
  | 'buyerSiteId'
  | 'correctsInvoiceId'
  | 'documentType'
  | 'sourceType'
  | 'sourceId'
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

export class SalesInvoiceDto {
  id: string;
  legalEntityId: string;
  siteId: string;
  buyerLegalEntityId: string;
  buyerSiteId: string;
  correctsInvoiceId: string | null;
  documentType: SalesInvoiceDocumentType;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  // Owed by another legal entity; none on a credit note or an invoice within one legal entity
  paymentStatus: SalesInvoicePaymentStatus | null;
  // The seller's registration needs the tax authority's e-invoice reference on it, and it isn't entered yet
  eInvoicePending: boolean;
  sellerRegistrationNumber: string;
  buyerRegistrationNumber: string;
  subtotal: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  totalAmount: CurrencyAmountDto;
  createdAt: string;

  // Shapes an invoice for the table, its amounts in the invoice currency
  static from(row: SalesInvoiceRow): SalesInvoiceDto {
    const dto = new SalesInvoiceDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.buyerLegalEntityId = row.buyerLegalEntityId;
    dto.buyerSiteId = row.buyerSiteId;
    dto.correctsInvoiceId = row.correctsInvoiceId;
    dto.documentType = row.documentType;
    dto.sourceType = row.sourceType;
    dto.sourceId = row.sourceId;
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
