import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ContentPrice } from '@/schemas/batch-size';
import { type PriceScale, type PriceScaleInput, priceScalesField } from '@/schemas/suppliers';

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

// Builds the post form's schema, needing chosen sites while the prices can't be posted for every site
export function buildPostQuotationSchema(options: { everySiteBlockedBy: string | null }) {
  return z.object({ siteIds: z.array(z.uuid()).optional() }).superRefine((data, ctx) => {
    if (options.everySiteBlockedBy && !data.siteIds?.length) {
      ctx.addIssue({ code: 'custom', path: ['siteIds'], message: options.everySiteBlockedBy });
    }
  });
}

export type PostQuotationFormData = z.infer<ReturnType<typeof buildPostQuotationSchema>>;

const quotationItemFields = {
  supplierItemCode: z.string().max(100, 'Code must be at most 100 characters'),
  mrp: zodCurrencyField({ optional: true, positive: true }).optional(),
  mrpId: z.uuid().nullish(),
  unitPrice: zodCurrencyField({ required: 'Unit price is required', positive: true }),
  pricedByContent: z.boolean(),
  schemeBuyQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  schemeFreeQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  scales: priceScalesField,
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
  // Set for a price of the content; the unit price is then what it comes to at the usual content
  contentPrice: ContentPrice | null;
  mrpId: string | null;
  mrp: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The quoted price's quantity breaks, lowest quantity first
  scales: PriceScale[];
  problems: QuotationLineProblem[];
}

export const QuotationLineProblemCodeValues = {
  UNIT_NOT_USABLE: 'UNIT_NOT_USABLE',
  SUPPLIER_ITEM_NOT_ALLOWED: 'SUPPLIER_ITEM_NOT_ALLOWED',
  MRP_NOT_RECORDED: 'MRP_NOT_RECORDED',
  PRICE_STARTS_SAME_DAY_EVERY_SITE: 'PRICE_STARTS_SAME_DAY_EVERY_SITE',
  PRICE_STARTS_SAME_DAY_AT_SITES: 'PRICE_STARTS_SAME_DAY_AT_SITES',
} as const;

export type QuotationLineProblemCode =
  (typeof QuotationLineProblemCodeValues)[keyof typeof QuotationLineProblemCodeValues];

export const QUOTATION_LINE_PROBLEM_LABELS: Record<QuotationLineProblemCode, string> = {
  UNIT_NOT_USABLE: 'Unit not usable',
  SUPPLIER_ITEM_NOT_ALLOWED: 'No supplier item',
  MRP_NOT_RECORDED: 'MRP not recorded',
  PRICE_STARTS_SAME_DAY_EVERY_SITE: 'Price starts same day',
  PRICE_STARTS_SAME_DAY_AT_SITES: 'Price starts same day at sites',
};

export const QUOTATION_LINE_PROBLEMS_BLOCKING_EVERY_POSTING: QuotationLineProblemCode[] = [
  QuotationLineProblemCodeValues.UNIT_NOT_USABLE,
  QuotationLineProblemCodeValues.SUPPLIER_ITEM_NOT_ALLOWED,
  QuotationLineProblemCodeValues.MRP_NOT_RECORDED,
];

export interface QuotationLineProblemSite {
  siteId: string;
  siteName: string;
}

export interface QuotationLineProblem {
  code: QuotationLineProblemCode;
  message: string;
  sites: QuotationLineProblemSite[];
}

export interface QuotationPostingProblem {
  lineId: string;
  inventoryItemName: string;
  uomSymbol: string;
  code: QuotationLineProblemCode;
  message: string;
}

export interface QuotationPostingTarget {
  canPost: boolean;
  problems: QuotationPostingProblem[];
}

export interface QuotationPostingSite extends QuotationPostingTarget {
  siteId: string;
  siteName: string;
}

export interface QuotationPostingOptions {
  everySite: QuotationPostingTarget;
  sites: QuotationPostingSite[];
}

export interface QuotationPostedSite {
  siteId: string;
  siteName: string;
}

export interface QuotationDetail extends QuotationData {
  items: QuotationItemData[];
  orderCurrencyCodes: CurrencyCode[];
  canAddSupplierItems: boolean;
  canAddItemMrps: boolean;
  postedSites: QuotationPostedSite[];
  problemLineCount: number;
}

export interface QuotationCounts {
  itemCount: number;
  postingChangeCount: number;
}

export const QuotationPostingChangeKindValues = {
  PRICE_SET: 'PRICE_SET',
  SUPPLIER_ITEM_CREATED: 'SUPPLIER_ITEM_CREATED',
  SUPPLIER_ITEM_CODE_SET: 'SUPPLIER_ITEM_CODE_SET',
  MRP_CREATED: 'MRP_CREATED',
} as const;

export type QuotationPostingChangeKind =
  (typeof QuotationPostingChangeKindValues)[keyof typeof QuotationPostingChangeKindValues];

export const QUOTATION_POSTING_CHANGE_LABELS: Record<QuotationPostingChangeKind, string> = {
  PRICE_SET: 'Price',
  SUPPLIER_ITEM_CREATED: 'Item added',
  SUPPLIER_ITEM_CODE_SET: 'Code changed',
  MRP_CREATED: 'MRP recorded',
};

export type QuotationPostingChange = QuotationPostingChangeFields &
  ({ siteId: null; siteName: null } | { siteId: string; siteName: string });

interface QuotationPostingChangeFields {
  id: string;
  kind: QuotationPostingChangeKind;
  inventoryItemName: string;
  uomSymbol: string;
  mrp: CurrencyValue | null;
  previousSupplierItemCode: string | null;
  supplierItemCode: string | null;
  previousPrice: CurrencyValue | null;
  price: CurrencyValue | null;
  priceChangePercent: number | null;
}

export type QuotationPostingChangesTableResponse = TableResponse<QuotationPostingChange>;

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
  pricedByContent: boolean;
  mrp?: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  scales: PriceScaleInput[];
}

export interface AddQuotationItemVars extends QuotationItemPayload {
  inventoryItemId: string;
  uomId: string;
}

export interface UpdateQuotationItemVars {
  itemId: string;
  data: QuotationItemPayload;
}
