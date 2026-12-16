import type { Address } from '@vritti/quantum-ui/address';
import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField } from '@vritti/quantum-ui/zod';

type BadgeVariant = BadgeProps['variant'];

export const SalesInvoiceViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
} as const;

export type SalesInvoiceView = (typeof SalesInvoiceViewValues)[keyof typeof SalesInvoiceViewValues];

export const salesInvoiceViewConfig: Record<SalesInvoiceView, { label: string; tableSlug: string }> = {
  ISSUED: { label: 'Issued', tableSlug: 'commerce-site-sales-invoices-issued' },
  RECEIVED: { label: 'Received', tableSlug: 'commerce-site-sales-invoices-received' },
};

export const LeSalesInvoiceViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
  E_INVOICE_PENDING: 'E_INVOICE_PENDING',
} as const;

export type LeSalesInvoiceView = (typeof LeSalesInvoiceViewValues)[keyof typeof LeSalesInvoiceViewValues];

export const leSalesInvoiceViewConfig: Record<LeSalesInvoiceView, { label: string; tableSlug: string }> = {
  ISSUED: { label: 'Issued', tableSlug: 'commerce-le-sales-invoices-issued' },
  RECEIVED: { label: 'Received', tableSlug: 'commerce-le-sales-invoices-received' },
  E_INVOICE_PENDING: { label: 'E-invoice pending', tableSlug: 'commerce-le-sales-invoices-e-invoice-pending' },
};

export const SalesInvoicePaymentStatusValues = {
  UNPAID: 'UNPAID',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
} as const;

export type SalesInvoicePaymentStatus =
  (typeof SalesInvoicePaymentStatusValues)[keyof typeof SalesInvoicePaymentStatusValues];

export const salesInvoicePaymentStatusConfig: Record<
  SalesInvoicePaymentStatus,
  { label: string; variant: BadgeVariant }
> = {
  UNPAID: { label: 'Unpaid', variant: 'warning' },
  PARTIAL: { label: 'Part paid', variant: 'info' },
  PAID: { label: 'Paid', variant: 'success' },
};

export const SettlementMethodValues = {
  BANK_TRANSFER: 'BANK_TRANSFER',
  NETTING: 'NETTING',
} as const;

export type SettlementMethod = (typeof SettlementMethodValues)[keyof typeof SettlementMethodValues];

export const settlementMethodConfig: Record<SettlementMethod, { label: string }> = {
  BANK_TRANSFER: { label: 'Bank transfer' },
  NETTING: { label: 'Set off' },
};

export const SalesInvoiceDocumentTypeValues = {
  INVOICE: 'INVOICE',
  CREDIT_NOTE: 'CREDIT_NOTE',
} as const;

export type SalesInvoiceDocumentType =
  (typeof SalesInvoiceDocumentTypeValues)[keyof typeof SalesInvoiceDocumentTypeValues];

export const salesInvoiceDocumentTypeConfig: Record<
  SalesInvoiceDocumentType,
  { label: string; variant: BadgeVariant }
> = {
  INVOICE: { label: 'Tax invoice', variant: 'info' },
  CREDIT_NOTE: { label: 'Credit note', variant: 'warning' },
};

export const SalesInvoiceSourceTypeValues = {
  STOCK_TRANSFER_ISSUE: 'STOCK_TRANSFER_ISSUE',
  STOCK_TRANSFER_RECEIPT: 'STOCK_TRANSFER_RECEIPT',
} as const;

export type SalesInvoiceSourceType = (typeof SalesInvoiceSourceTypeValues)[keyof typeof SalesInvoiceSourceTypeValues];

export const salesInvoiceSourceTypeConfig: Record<SalesInvoiceSourceType, { label: string }> = {
  STOCK_TRANSFER_ISSUE: { label: 'Stock transfer issue' },
  STOCK_TRANSFER_RECEIPT: { label: 'Write-off at receipt' },
};

export interface SalesInvoiceSite {
  id: string;
  name: string;
  code: string;
}

export interface SalesInvoiceTableRow {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  paymentStatus: SalesInvoicePaymentStatus | null;
  eInvoicePending: boolean;
  documentType: SalesInvoiceDocumentType;
  correctsInvoiceId: string | null;
  legalEntityId: string;
  buyerLegalEntityId: string;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  sellerSite: SalesInvoiceSite;
  buyerSite: SalesInvoiceSite;
  sellerRegistrationNumber: string;
  buyerRegistrationNumber: string;
  subtotal: CurrencyValue;
  taxAmount: CurrencyValue;
  totalAmount: CurrencyValue;
  createdAt: string;
}

export type SalesInvoicesTableResponse = TableResponse<SalesInvoiceTableRow>;

export interface SalesInvoicePlaceOfSupply {
  id: string;
  name: string;
  regionCode: string | null;
}

export interface SalesInvoiceTax {
  taxComponentId: string;
  componentCode: string;
  componentName: string;
  rate: string;
  taxableValue: CurrencyValue;
  taxAmount: CurrencyValue;
}

export interface SalesInvoiceLine {
  id: string;
  lineNumber: number;
  correctsLineId: string | null;
  inventoryItemId: string;
  itemName: string;
  itemSku: string;
  commodityCode: string | null;
  uomId: string;
  uomSymbol: string;
  unitQty: string;
  stockQty: string;
  unitPrice: CurrencyValue;
  taxableValue: CurrencyValue;
  taxAmount: CurrencyValue;
  lineTotal: CurrencyValue;
  taxClassId: string;
  taxes: SalesInvoiceTax[];
}

export interface SalesInvoiceRef {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
}

export interface SalesInvoicePayment {
  dueDate: string;
  paymentTerm: { id: string; name: string };
  status: SalesInvoicePaymentStatus;
  outstanding: CurrencyValue;
}

export interface SalesCreditNoteSummary {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  totalAmount: CurrencyValue;
}

export interface SalesInvoiceSettlement {
  id: string;
  amount: CurrencyValue;
  paymentDate: string;
  method: SettlementMethod;
  reference: string | null;
  createdBy: string;
  createdAt: string;
}

export interface SalesInvoiceDetail {
  id: string;
  legalEntityId: string;
  sellerSite: SalesInvoiceSite;
  buyerLegalEntityId: string;
  buyerSite: SalesInvoiceSite;
  documentType: SalesInvoiceDocumentType;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  correctsInvoice: SalesInvoiceRef | null;
  invoiceNumber: string;
  invoiceDate: string;
  payment: SalesInvoicePayment | null;
  sellerRegistrationId: string;
  sellerRegistrationNumber: string;
  sellerLegalName: string;
  sellerAddress: Address | null;
  buyerRegistrationId: string;
  buyerRegistrationNumber: string;
  buyerLegalName: string;
  buyerAddress: Address | null;
  placeOfSupply: SalesInvoicePlaceOfSupply | null;
  currencyCode: string;
  subtotal: CurrencyValue;
  taxAmount: CurrencyValue;
  totalAmount: CurrencyValue;
  eInvoiceRequired: boolean;
  eInvoiceReference: string | null;
  eInvoiceAckNumber: string | null;
  eInvoiceAckDate: string | null;
  createdBy: string | null;
  createdAt: string;
  lines: SalesInvoiceLine[];
  taxSummary: SalesInvoiceTax[];
  creditNotes: SalesCreditNoteSummary[];
  settlements: SalesInvoiceSettlement[];
}

// At a legal entity, whether it raised the invoice or another legal entity raised it to it
export type LeSalesInvoiceDetail = SalesInvoiceDetail & { issuedHere: boolean };

export interface IntercompanyLegalEntity {
  id: string;
  name: string;
}

export interface IntercompanyBalance {
  sellerLegalEntity: IntercompanyLegalEntity;
  buyerLegalEntity: IntercompanyLegalEntity;
  openInvoiceCount: number;
  invoicedAmount: CurrencyValue;
  creditedAmount: CurrencyValue;
  paidAmount: CurrencyValue;
  outstandingAmount: CurrencyValue;
}

export const recordSettlementSchema = z.object({
  amount: zodCurrencyField({ required: 'Amount is required' }).pipe(
    z.object({ currency: zodCurrencyCode(), value: z.string() }),
  ),
  paymentDate: z.string({ error: 'Date is required' }).min(1, 'Date is required'),
  method: z.enum([SettlementMethodValues.BANK_TRANSFER, SettlementMethodValues.NETTING], {
    error: 'Method is required',
  }),
  reference: z
    .string()
    .trim()
    .max(100, 'Reference must be 100 characters or less')
    .transform((value) => (value === '' ? null : value)),
});

export type RecordSettlementFormValues = z.input<typeof recordSettlementSchema>;
export type RecordSettlementData = z.output<typeof recordSettlementSchema>;

export const setEInvoiceSchema = z.object({
  reference: z
    .string({ error: 'Reference is required' })
    .trim()
    .min(1, 'Reference is required')
    .max(64, 'Reference must be 64 characters or less'),
  ackNumber: z
    .string({ error: 'Acknowledgement number is required' })
    .trim()
    .min(1, 'Acknowledgement number is required')
    .max(30, 'Acknowledgement number must be 30 characters or less'),
  ackDate: z.string({ error: 'Acknowledgement date is required' }).min(1, 'Acknowledgement date is required'),
});

export type SetEInvoiceFormValues = z.input<typeof setEInvoiceSchema>;
export type SetEInvoiceData = z.output<typeof setEInvoiceSchema>;

// The place of supply as on the invoice: the state with its GST state code
export function formatPlaceOfSupply(placeOfSupply: SalesInvoicePlaceOfSupply): string {
  return placeOfSupply.regionCode ? `${placeOfSupply.regionCode} - ${placeOfSupply.name}` : placeOfSupply.name;
}
