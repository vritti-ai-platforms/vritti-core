import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';

export const QuotationStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
} as const;

export type QuotationStatus = (typeof QuotationStatusValues)[keyof typeof QuotationStatusValues];

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  DRAFT: 'Draft',
  POSTED: 'Posted',
};

export type QuotationValidity = 'CURRENT' | 'UPCOMING' | 'EXPIRED';

export const QUOTATION_VALIDITY_LABELS: Record<QuotationValidity, string> = {
  CURRENT: 'Valid now',
  UPCOMING: 'Upcoming',
  EXPIRED: 'Expired',
};

const quotationHeaderFields = {
  quotationNumber: z.string({ error: 'Quotation number is required' }).min(1, 'Quotation number is required').max(100),
  quotationDate: z.string({ error: 'Quotation date is required' }).min(1, 'Quotation date is required'),
  currencyCode: zodCurrencyCode('Currency is required'),
  validFrom: z.string({ error: 'Valid from is required' }).min(1, 'Valid from is required'),
  validTo: z.string().nullable().optional(),
  note: z.string().max(500, 'Note must be at most 500 characters'),
};

const validityOrdered = {
  check: (data: { validFrom: string; validTo?: string | null }) => !data.validTo || data.validTo >= data.validFrom,
  params: { message: 'Valid to must be on or after valid from', path: ['validTo'] },
};

export const createQuotationSchema = z
  .object({ supplierId: z.uuid('Supplier is required'), ...quotationHeaderFields })
  .refine(validityOrdered.check, validityOrdered.params);

export type CreateQuotationFormData = z.infer<typeof createQuotationSchema>;

export const updateQuotationSchema = z
  .object(quotationHeaderFields)
  .refine(validityOrdered.check, validityOrdered.params);

export type UpdateQuotationFormData = z.infer<typeof updateQuotationSchema>;

const quotationItemFields = {
  supplierItemCode: z.string().max(100, 'Code must be at most 100 characters'),
  mrp: zodCurrencyField({ optional: true, positive: true }).optional(),
  mrpId: z.uuid().nullish(),
  unitPrice: zodCurrencyField({ required: 'Unit price is required', positive: true }),
  schemeBuyQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  schemeFreeQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
};

const schemeComplete = {
  check: (data: { schemeBuyQty?: number | null; schemeFreeQty?: number | null }) =>
    (data.schemeBuyQty == null) === (data.schemeFreeQty == null),
  params: { message: 'Enter both the buy and free quantity', path: ['schemeFreeQty'] },
};

// A quotation line names an item and one of its units, or — where the purchasing organization may not add supplier
// items — one of the supplier's items, which fills both
export function buildQuotationItemSchema(options: { bySupplierItem: boolean }) {
  return z
    .object({
      supplierItemId: options.bySupplierItem ? z.uuid('Supplier item is required') : z.uuid().optional(),
      inventoryItemId: z.uuid('Item is required'),
      uomId: z.uuid('Unit is required'),
      ...quotationItemFields,
    })
    .refine(schemeComplete.check, schemeComplete.params);
}

export type QuotationItemFormData = z.infer<ReturnType<typeof buildQuotationItemSchema>>;

export interface QuotationData {
  id: string;
  supplierId: string;
  supplierName: string;
  purchaseId: string | null;
  purchaseNumber: string | null;
  purchasingOrganizationId: string;
  quotationNumber: string;
  quotationDate: string;
  currencyCode: CurrencyCode;
  validFrom: string;
  validTo: string | null;
  note: string | null;
  status: QuotationStatus;
  postedAt: string | null;
  postedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedQuotation {
  id: string;
  quotationNumber: string;
}

export interface QuotationItemData {
  id: string;
  inventoryItemId: string;
  uomId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  uomSymbol: string;
  unitPrice: CurrencyValue;
  mrpId: string | null;
  mrp: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface QuotationDetail extends QuotationData {
  items: QuotationItemData[];
  orderCurrencyCodes: CurrencyCode[];
  canAddSupplierItems: boolean;
  canAddItemMrps: boolean;
}

export interface QuotationCounts {
  itemCount: number;
}

export type QuotationsTableResponse = TableResponse<QuotationData>;

export interface UpdateQuotationPayload {
  quotationNumber?: string;
  quotationDate?: string;
  currencyCode?: CurrencyCode;
  validFrom?: string;
  validTo?: string | null;
  note?: string | null;
}

export interface CreateQuotationPayload {
  supplierId: string;
  quotationNumber: string;
  currencyCode: CurrencyCode;
  quotationDate: string;
  validFrom: string;
  validTo: string | null;
  note: string | null;
}

export interface QuotationItemPayload {
  supplierItemCode?: string | null;
  unitPrice: CurrencyValue;
  mrp?: CurrencyValue | null;
  mrpId?: string | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface AddQuotationItemVars extends QuotationItemPayload {
  inventoryItemId: string;
  uomId: string;
}

export interface UpdateQuotationItemVars {
  itemId: string;
  data: QuotationItemPayload;
}
