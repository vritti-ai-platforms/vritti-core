import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';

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
} as const;

export type SalesInvoiceSourceType = (typeof SalesInvoiceSourceTypeValues)[keyof typeof SalesInvoiceSourceTypeValues];

export const salesInvoiceSourceTypeConfig: Record<SalesInvoiceSourceType, { label: string }> = {
  STOCK_TRANSFER_ISSUE: { label: 'Stock transfer issue' },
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
  documentType: SalesInvoiceDocumentType;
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

export interface SalesInvoiceAddress {
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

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

export interface SalesInvoiceDetail {
  id: string;
  legalEntityId: string;
  sellerSite: SalesInvoiceSite;
  buyerLegalEntityId: string;
  buyerSite: SalesInvoiceSite;
  documentType: SalesInvoiceDocumentType;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  sellerRegistrationId: string;
  sellerRegistrationNumber: string;
  sellerLegalName: string;
  sellerAddress: SalesInvoiceAddress | null;
  buyerRegistrationId: string;
  buyerRegistrationNumber: string;
  buyerLegalName: string;
  buyerAddress: SalesInvoiceAddress | null;
  placeOfSupply: SalesInvoicePlaceOfSupply | null;
  currencyCode: string;
  subtotal: CurrencyValue;
  taxAmount: CurrencyValue;
  totalAmount: CurrencyValue;
  eInvoiceReference: string | null;
  eInvoiceAckNumber: string | null;
  eInvoiceAckDate: string | null;
  createdBy: string | null;
  createdAt: string;
  lines: SalesInvoiceLine[];
  taxSummary: SalesInvoiceTax[];
}

// An address as one line, its parts in order
export function formatSalesInvoiceAddress(address: SalesInvoiceAddress): string {
  return [address.address, address.city, address.state, address.postalCode, address.country].filter(Boolean).join(', ');
}

// The place of supply as on the invoice: the state with its GST state code
export function formatPlaceOfSupply(placeOfSupply: SalesInvoicePlaceOfSupply): string {
  return placeOfSupply.regionCode ? `${placeOfSupply.regionCode} - ${placeOfSupply.name}` : placeOfSupply.name;
}
