import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SalesInvoice, SalesInvoiceDocumentType, SalesInvoiceSourceType } from '@/db/schema';

export type SalesInvoiceRow = Pick<
  SalesInvoice,
  | 'id'
  | 'siteId'
  | 'buyerSiteId'
  | 'documentType'
  | 'sourceType'
  | 'sourceId'
  | 'invoiceNumber'
  | 'invoiceDate'
  | 'dueDate'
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
  siteId: string;
  buyerSiteId: string;
  documentType: SalesInvoiceDocumentType;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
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
    dto.siteId = row.siteId;
    dto.buyerSiteId = row.buyerSiteId;
    dto.documentType = row.documentType;
    dto.sourceType = row.sourceType;
    dto.sourceId = row.sourceId;
    dto.invoiceNumber = row.invoiceNumber;
    dto.invoiceDate = row.invoiceDate;
    dto.dueDate = row.dueDate;
    dto.sellerRegistrationNumber = row.sellerRegistrationNumber;
    dto.buyerRegistrationNumber = row.buyerRegistrationNumber;
    dto.subtotal = CurrencyAmountDto.from(row.subtotal, row.currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, row.currencyCode);
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}
