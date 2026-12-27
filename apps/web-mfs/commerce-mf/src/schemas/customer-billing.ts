import type { Address } from '@vritti/quantum-ui/address';
import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField } from '@vritti/quantum-ui/zod';
import type { ExchangeRatio } from '@/utils/exchangeRatio';

type BadgeVariant = BadgeProps['variant'];

export const CustomerBillingViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
} as const;

export type CustomerBillingView = (typeof CustomerBillingViewValues)[keyof typeof CustomerBillingViewValues];

export const customerBillingViewConfig: Record<CustomerBillingView, { label: string; tableSlug: string }> = {
  ISSUED: { label: 'Issued', tableSlug: 'commerce-site-customer-billing-issued' },
  RECEIVED: { label: 'Received', tableSlug: 'commerce-site-customer-billing-received' },
};

export const LeCustomerBillingViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
  E_INVOICE_PENDING: 'E_INVOICE_PENDING',
} as const;

export type LeCustomerBillingView = (typeof LeCustomerBillingViewValues)[keyof typeof LeCustomerBillingViewValues];

export const leCustomerBillingViewConfig: Record<LeCustomerBillingView, { label: string; tableSlug: string }> = {
  ISSUED: { label: 'Issued', tableSlug: 'commerce-le-customer-billing-issued' },
  RECEIVED: { label: 'Received', tableSlug: 'commerce-le-customer-billing-received' },
  E_INVOICE_PENDING: { label: 'E-invoice pending', tableSlug: 'commerce-le-customer-billing-e-invoice-pending' },
};

export const CustomerBillingPaymentStatusValues = {
  UNPAID: 'UNPAID',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
} as const;

export type CustomerBillingPaymentStatus =
  (typeof CustomerBillingPaymentStatusValues)[keyof typeof CustomerBillingPaymentStatusValues];

export const customerBillingPaymentStatusConfig: Record<
  CustomerBillingPaymentStatus,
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

export const CustomerBillingDocumentTypeValues = {
  INVOICE: 'INVOICE',
  CREDIT_NOTE: 'CREDIT_NOTE',
} as const;

export type CustomerBillingDocumentType =
  (typeof CustomerBillingDocumentTypeValues)[keyof typeof CustomerBillingDocumentTypeValues];

export const customerBillingDocumentTypeConfig: Record<
  CustomerBillingDocumentType,
  { label: string; variant: BadgeVariant }
> = {
  INVOICE: { label: 'Tax invoice', variant: 'info' },
  CREDIT_NOTE: { label: 'Credit note', variant: 'warning' },
};

export const CustomerBillingLineTypeValues = {
  ITEM: 'ITEM',
  CHARGE: 'CHARGE',
} as const;

export type CustomerBillingLineType =
  (typeof CustomerBillingLineTypeValues)[keyof typeof CustomerBillingLineTypeValues];

export interface CustomerBillingSite {
  id: string;
  name: string;
  code: string;
}

export interface CustomerBillingTableRow {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  paymentStatus: CustomerBillingPaymentStatus | null;
  eInvoicePending: boolean;
  documentType: CustomerBillingDocumentType;
  correctsInvoiceId: string | null;
  legalEntityId: string;
  // The buying legal entity and site of ours; null on a shop sale
  buyerLegalEntityId: string | null;
  partyId: string;
  buyerLegalName: string;
  outboundDeliveryId: string;
  sellerSite: CustomerBillingSite;
  buyerSite: CustomerBillingSite | null;
  // Null where the side is not tax-registered
  sellerRegistrationNumber: string | null;
  buyerRegistrationNumber: string | null;
  subtotal: CurrencyValue;
  taxAmount: CurrencyValue;
  totalAmount: CurrencyValue;
  createdAt: string;
}

export type CustomerBillingTableResponse = TableResponse<CustomerBillingTableRow>;

// Who an invoice is billed to: the site of ours buying, or the customer of a shop sale
export function billedToName(invoice: Pick<CustomerBillingTableRow, 'buyerSite' | 'buyerLegalName'>): string {
  return invoice.buyerSite ? invoice.buyerSite.name : invoice.buyerLegalName;
}

export interface CustomerBillingPlaceOfSupply {
  id: string;
  name: string;
  regionCode: string | null;
}

export interface CustomerBillingTax {
  taxComponentId: string;
  componentCode: string;
  componentName: string;
  rate: string;
  taxableValue: CurrencyValue;
  taxAmount: CurrencyValue;
}

export interface CustomerBillingLine {
  id: string;
  lineNumber: number;
  correctsLineId: string | null;
  lineType: CustomerBillingLineType;
  orderItemId: string | null;
  // The stocked item, its unit and its stock quantity on a B2B order's line; null on a shop order's line and a charge
  inventoryItemId: string | null;
  itemName: string;
  itemSku: string | null;
  commodityCode: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  unitQty: string;
  stockQty: string | null;
  unitPrice: CurrencyValue;
  taxableValue: CurrencyValue;
  taxAmount: CurrencyValue;
  lineTotal: CurrencyValue;
  taxClassId: string | null;
  taxes: CustomerBillingTax[];
}

export interface CustomerBillingRef {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
}

export interface CustomerBillingPayment {
  dueDate: string;
  paymentTerm: { id: string; name: string };
  status: CustomerBillingPaymentStatus;
  outstanding: CurrencyValue;
}

export interface SalesCreditNoteSummary {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  outboundDeliveryId: string;
  totalAmount: CurrencyValue;
}

export interface CustomerBillingSettlement {
  id: string;
  amount: CurrencyValue;
  paymentDate: string;
  method: SettlementMethod;
  reference: string | null;
  createdBy: string;
  createdAt: string;
}

export interface CustomerBillingDetail {
  id: string;
  legalEntityId: string;
  sellerSite: CustomerBillingSite;
  // The buying legal entity and site of ours; null on a shop sale
  buyerLegalEntityId: string | null;
  buyerSite: CustomerBillingSite | null;
  documentType: CustomerBillingDocumentType;
  partyId: string;
  outboundDeliveryId: string;
  // The numbers of the order and delivery billed; null where you can't read the seller's orders
  source: { deliveryNumber: string; orderNumbers: string[] } | null;
  correctsInvoice: CustomerBillingRef | null;
  invoiceNumber: string;
  invoiceDate: string;
  payment: CustomerBillingPayment | null;
  sellerRegistrationId: string | null;
  sellerRegistrationNumber: string | null;
  sellerLegalName: string;
  sellerAddress: Address | null;
  buyerRegistrationId: string | null;
  buyerRegistrationNumber: string | null;
  buyerLegalName: string;
  buyerAddress: Address | null;
  placeOfSupply: CustomerBillingPlaceOfSupply | null;
  currencyCode: string;
  // What the invoice's currency is worth in the currency of the seller's legal entity
  exchangeRate: ExchangeRatio;
  subtotal: CurrencyValue;
  taxAmount: CurrencyValue;
  totalAmount: CurrencyValue;
  eInvoiceRequired: boolean;
  eInvoiceReference: string | null;
  eInvoiceAckNumber: string | null;
  eInvoiceAckDate: string | null;
  createdBy: string | null;
  createdAt: string;
  lines: CustomerBillingLine[];
  taxSummary: CustomerBillingTax[];
  creditNotes: SalesCreditNoteSummary[];
  settlements: CustomerBillingSettlement[];
}

// At a legal entity, whether it raised the invoice or another legal entity raised it to it
export type LeCustomerBillingDetail = CustomerBillingDetail & { issuedHere: boolean };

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
export function formatPlaceOfSupply(placeOfSupply: CustomerBillingPlaceOfSupply): string {
  return placeOfSupply.regionCode ? `${placeOfSupply.regionCode} - ${placeOfSupply.name}` : placeOfSupply.name;
}
