import { CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import {
  type ExchangeRatio,
  type SupplierBillingDocumentType,
  SupplierBillingDocumentTypeValues,
  type SupplierBillingPaymentStatus,
  type SupplierBillingSource,
  SupplierBillingSourceValues,
  type SupplierBillingStatus,
  SupplierBillingStatusValues,
} from '@/db/schema';
import type { SupplierBillingPurchaseRef, SupplierBillingRow } from '../../repositories/supplier-billing.repository';
import type { SupplierBillingHoldDto } from './supplier-billing-hold.dto';
import type { SupplierBillingLineDto } from './supplier-billing-line.dto';

export class SupplierBillingDto {
  id: string;
  legalEntityId: string;
  siteId: string | null;
  supplierId: string;
  supplierName: string;
  partyTaxRegistrationId: string | null;
  poNumbers: string[];
  purchases: SupplierBillingPurchaseRef[];
  isReceiveWithInvoice: boolean;
  documentType: SupplierBillingDocumentType;
  correctsBillingId: string | null;
  settlesBillingId: string | null;
  purchaseOrderId: string | null;
  customerBillingId: string | null;
  documentNumber: string;
  documentDate: string;
  taxDate: string;
  source: SupplierBillingSource;
  currencyCode: string;
  exchangeRate: ExchangeRatio;
  // Empty on a billing between sites of one of our companies, which owes nothing
  paymentTermId: string | null;
  paymentTermName: string | null;
  dueDate: string | null;
  status: SupplierBillingStatus;
  paymentStatus: SupplierBillingPaymentStatus | null;
  subtotal: CurrencyAmountDto;
  discountAmount: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  totalAmount: CurrencyAmountDto;
  openHoldCount: number;
  lineCount: number;
  notes: string | null;
  postedAt: string | null;
  isPayable: boolean;
  canEdit: boolean;
  canPost: boolean;
  canCancel: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  // Shapes an invoice header; it is payable once posted, with no open blocking hold and the supplier's payments not
  // blocked; another of our companies' invoice is never edited or cancelled here
  static from(row: SupplierBillingRow): SupplierBillingDto {
    const dto = new SupplierBillingDto();
    const isDraft = row.status === SupplierBillingStatusValues.DRAFT;
    const isCancelled = row.status === SupplierBillingStatusValues.CANCELLED;
    const isIntercompany = row.source === SupplierBillingSourceValues.INTERCOMPANY;
    // The credit note of what an invoice bills and we refused, which follows that invoice
    const isRefusalCredit =
      row.source === SupplierBillingSourceValues.ENTERED &&
      row.documentType === SupplierBillingDocumentTypeValues.CREDIT_NOTE;
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName ?? '';
    dto.partyTaxRegistrationId = row.partyTaxRegistrationId;
    dto.poNumbers = row.poNumbers;
    dto.purchases = row.purchases;
    dto.isReceiveWithInvoice = row.isReceiveWithInvoice;
    dto.documentType = row.documentType;
    dto.correctsBillingId = row.correctsBillingId;
    dto.settlesBillingId = row.settlesBillingId;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.customerBillingId = row.customerBillingId;
    dto.documentNumber = row.documentNumber;
    dto.documentDate = row.documentDate;
    dto.taxDate = row.taxDate;
    dto.source = row.source;
    dto.currencyCode = row.currencyCode;
    dto.exchangeRate = row.exchangeRate;
    dto.paymentTermId = row.paymentTermId;
    dto.paymentTermName = row.paymentTermName;
    dto.dueDate = row.dueDate;
    dto.status = row.status;
    dto.paymentStatus = row.paymentStatus;
    dto.subtotal = CurrencyAmountDto.from(row.subtotal, row.currencyCode);
    dto.discountAmount = CurrencyAmountDto.from(row.discountAmount, row.currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, row.currencyCode);
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    dto.openHoldCount = row.openHoldCount;
    dto.lineCount = row.lineCount;
    dto.notes = row.notes;
    dto.postedAt = row.postedAt?.toISOString() ?? null;
    dto.isPayable =
      row.status === SupplierBillingStatusValues.POSTED && row.openHoldCount === 0 && !row.isSupplierPaymentBlocked;
    dto.canEdit = !isCancelled && !isIntercompany && !isRefusalCredit;
    dto.canPost = isDraft && row.lineCount > 0;
    const isSelfInvoiceDraft = isDraft && row.source === SupplierBillingSourceValues.SELF_INVOICED;
    dto.canCancel = !isCancelled && !isSelfInvoiceDraft && !isIntercompany && !isRefusalCredit;
    dto.canDelete = isDraft && !isSelfInvoiceDraft;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}

export class SupplierBillingDetailDto extends SupplierBillingDto {
  lines: SupplierBillingLineDto[];
  holds: SupplierBillingHoldDto[];
  // What it bills that we refused, and what is owed without it
  refusedAmount: CurrencyAmountDto;
  payableAmount: CurrencyAmountDto;

  static fromDetail(
    row: SupplierBillingRow,
    lines: SupplierBillingLineDto[],
    holds: SupplierBillingHoldDto[],
  ): SupplierBillingDetailDto {
    const dto = Object.assign(new SupplierBillingDetailDto(), SupplierBillingDto.from(row));
    dto.lines = lines;
    dto.holds = holds;
    const refused = lines
      .filter((line) => line.isRefused && row.documentType === SupplierBillingDocumentTypeValues.INVOICE)
      .reduce(
        (total, line) => total + majorToMinor(line.lineTotal.value, row.currencyCode as CurrencyCode, 'lineTotal'),
        0n,
      );
    dto.refusedAmount = CurrencyAmountDto.from(refused, row.currencyCode);
    dto.payableAmount = CurrencyAmountDto.from(row.totalAmount - refused, row.currencyCode);
    return dto;
  }
}
