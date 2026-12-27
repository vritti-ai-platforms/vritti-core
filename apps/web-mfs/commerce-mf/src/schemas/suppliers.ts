import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { SupplierPickerDeliveryCost } from './delivery-costs';

// Whether a supplier is another business or a site of ours, as the supplier tables filter by it
export const SupplierKindValues = {
  EXTERNAL: 'EXTERNAL',
  INTERNAL: 'INTERNAL',
} as const;

export type SupplierKind = (typeof SupplierKindValues)[keyof typeof SupplierKindValues];

export const SUPPLIER_KIND_OPTIONS: { value: SupplierKind; label: string }[] = [
  { value: SupplierKindValues.EXTERNAL, label: 'External' },
  { value: SupplierKindValues.INTERNAL, label: 'Internal' },
];

const supplierMasterFields = {
  notes: z.string().max(500, 'Notes must be at most 500 characters'),
  purchasingBlocked: z.boolean(),
  postingBlocked: z.boolean(),
  isActive: z.boolean(),
};

export const createSupplierSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(SupplierKindValues.EXTERNAL),
    partyId: z.uuid('Company or person is required'),
    code: zodCodeField({ max: 100 }),
    ...supplierMasterFields,
  }),
  z.object({
    kind: z.literal(SupplierKindValues.INTERNAL),
    partyId: z.uuid('Legal entity is required'),
    siteId: z.uuid('Site is required'),
    ...supplierMasterFields,
  }),
]);

export const updateSupplierSchema = z.object({
  code: zodCodeField({ max: 100 }),
  notes: z.string().max(500, 'Notes must be at most 500 characters'),
});

const leadTimeDaysField = zodNumericField({ integer: true, min: 0, max: 365, maxMessage: 'At most 365 days' });
const clearableLeadTimeDaysField = zodNumericField({
  integer: true,
  min: 0,
  max: 365,
  maxMessage: 'At most 365 days',
  nullable: true,
}).optional();

export const addSupplierItemSchema = z.object({
  inventoryItemId: z.uuid('Inventory item is required'),
  supplierItemCode: z.string().max(100),
  supplierItemName: z.string().max(255),
  uomId: z.uuid('Unit of measure is required'),
  minOrderQuantity: zodNumericField({ positive: true }).optional(),
  defaultLeadTimeDays: leadTimeDaysField.optional(),
});

// Adds a supplier to an inventory item: the same terms as adding the item from the supplier, with the supplier and the
// sites that buy it picked
export const addInventoryItemSupplierSchema = addSupplierItemSchema
  .omit({ inventoryItemId: true })
  .extend({ supplierId: z.uuid('Supplier is required') });

export const updateSupplierItemSchema = z.object({
  supplierItemCode: z.string().max(100),
  supplierItemName: z.string().max(255),
  uomId: z.uuid('Unit of measure is required'),
  minOrderQuantity: zodNumericField({ positive: true, nullable: true }).optional(),
  defaultLeadTimeDays: clearableLeadTimeDaysField,
});

export const setSupplierItemMinOrderSchema = z.object({
  minOrderQuantity: zodNumericField({ positive: true, nullable: true }).optional(),
});

export type SetSupplierItemMinOrderFormData = z.infer<typeof setSupplierItemMinOrderSchema>;

export const setSupplierItemDefaultLeadTimeSchema = z.object({
  defaultLeadTimeDays: clearableLeadTimeDaysField,
});

export type SetSupplierItemDefaultLeadTimeFormData = z.infer<typeof setSupplierItemDefaultLeadTimeSchema>;

export type CreateSupplierFormData = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierFormData = z.infer<typeof updateSupplierSchema>;
export type AddSupplierItemFormData = z.infer<typeof addSupplierItemSchema>;
export type AddInventoryItemSupplierFormData = z.infer<typeof addInventoryItemSupplierSchema>;
export type UpdateSupplierItemFormData = z.infer<typeof updateSupplierItemSchema>;

interface CreateSupplierMasterFields {
  notes: string | null;
  purchasingBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
}

// Another business or person under a code of its own, or a site of ours under its legal entity's company and its code
export type CreateSupplierPayload =
  | (CreateSupplierMasterFields & { kind: typeof SupplierKindValues.EXTERNAL; partyId: string; code: string })
  | (CreateSupplierMasterFields & { kind: typeof SupplierKindValues.INTERNAL; partyId: string; siteId: string });

export interface UpdateSupplierPayload {
  code?: string;
  notes: string | null;
}

export interface UpdateSupplierVars {
  id: string;
  data: UpdateSupplierPayload;
}

export interface SetSupplierActiveVars {
  id: string;
  isActive: boolean;
}

export interface BulkSetSupplierActiveVars {
  ids: string[];
  isActive: boolean;
}

export interface SetSupplierPurchasingBlockedVars {
  id: string;
  purchasingBlocked: boolean;
}

export interface SetSupplierPostingBlockedVars {
  id: string;
  postingBlocked: boolean;
}

export interface AddSupplierItemPayload {
  inventoryItemId: string;
  supplierItemCode: string | null;
  supplierItemName: string | null;
  uomId: string;
  minOrderQuantity?: number;
  defaultLeadTimeDays?: number;
}

export interface UpdateSupplierItemPayload {
  supplierItemCode: string | null;
  supplierItemName: string | null;
  uomId: string;
  minOrderQuantity: number | null;
  defaultLeadTimeDays: number | null;
}

export interface UpdateSupplierItemVars {
  itemId: string;
  data: UpdateSupplierItemPayload;
}

export interface BulkSetSupplierItemMinOrderPayload {
  supplierItemIds: string[];
  minOrderQuantity: number | null;
}

export interface BulkSetSupplierItemDefaultLeadTimePayload {
  supplierItemIds: string[];
  defaultLeadTimeDays: number | null;
}

export interface AddInventoryItemSupplierPayload {
  supplierId: string;
  supplierItemCode?: string;
  supplierItemName: string | null;
  uomId: string;
  minOrderQuantity?: number;
  defaultLeadTimeDays?: number;
}

export type SuppliersTableResponse = TableResponse<SupplierData>;
export type SupplierItemsTableResponse = TableResponse<SupplierItemTableRow>;

// What creating a supplier returns
export interface CreatedSupplier {
  id: string;
  code: string;
}

// The site of ours an internal supplier is: it supplies our other sites by stock transfer
export interface SupplyingSite {
  id: string;
  name: string;
  code: string;
}

// A supplier of the organization; its blocks stop buying in every purchasing organization and posting in every legal
// entity. An internal supplier names the site of ours it is; an external one has none
export interface SupplierData {
  id: string;
  partyId: string;
  partyName: string;
  code: string;
  supplyingSite: SupplyingSite | null;
  notes: string | null;
  purchasingBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const SupplierPartyTypeValues = {
  COMPANY: 'COMPANY',
  PERSON: 'PERSON',
} as const;

export type SupplierPartyType = (typeof SupplierPartyTypeValues)[keyof typeof SupplierPartyTypeValues];

// What a new supplier is, as the add dialog asks: a company, a person or a site of ours
export const NewSupplierTypeValues = {
  ...SupplierPartyTypeValues,
  SITE: 'SITE',
} as const;

export type NewSupplierType = (typeof NewSupplierTypeValues)[keyof typeof NewSupplierTypeValues];

export const NEW_SUPPLIER_TYPE_OPTIONS: { value: NewSupplierType; label: string }[] = [
  { value: NewSupplierTypeValues.COMPANY, label: 'Company' },
  { value: NewSupplierTypeValues.PERSON, label: 'Person' },
  { value: NewSupplierTypeValues.SITE, label: 'Site of Ours' },
];

export interface SupplierItemData {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  // What the supplier calls the item; purchase orders print it instead of the item's name
  supplierItemName: string | null;
  uomId: string;
  uomSymbol: string;
  // The least the supplier sells per order, in the item's unit
  minOrderQuantity: number | null;
  // Days from order to delivery, which every purchasing org follows unless it sets its own; null when unknown
  defaultLeadTimeDays: number | null;
  // Sites where this supplier is the preferred one for the item
  preferredSiteCount: number;
}

// A supplier item in the organization's table: an item with any price can neither be deleted nor change its unit
export interface SupplierItemTableRow extends SupplierItemData {
  priceCount: number;
  pricedPurchasingOrgCount: number;
  canDelete: boolean;
}

export interface SupplierSourcingRuleTerms {
  supplierSourcingRuleId: string | null;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  unitPrice: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
}

// A supplier item as the session site buys it: the supplier's item with the site's terms and its price in force there
export interface SupplierSourcingRuleData extends SupplierSourcingRuleTerms {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  defaultLeadTimeDays: number | null;
}

export type SupplierSourcingRuleDetail = SupplierSourcingRuleData;

export interface InventoryItemSupplierData extends SupplierSourcingRuleTerms {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierItemCode: string | null;
  supplierItemName: string | null;
  uomId: string;
  uomSymbol: string;
  // Sites the supplier item is set up at
  siteCount: number;
}

export type InventoryItemSuppliersTableResponse = TableResponse<InventoryItemSupplierData>;

export interface SupplierDetail extends SupplierData {
  partyType: SupplierPartyType;
  partyTaxId: string | null;
  partyTaxIdType: string | null;
  // Whether the party holds an active tax registration
  hasSalesTaxRegistration: boolean;
  // How many purchasing organizations and legal entities the supplier is enrolled in
  purchasingOrgCount: number;
  legalEntityCount: number;
  itemCount: number;
}

// How many rows each tab of a supplier's detail page lists
export interface SupplierCounts {
  itemCount: number;
  personCount: number;
  purchasingOrgCount: number;
  legalEntityCount: number;
}

const PRICE_SOURCES = ['QUOTATION', 'MANUAL', 'PURCHASE_ORDER'] as const;
export type SupplierPriceSource = (typeof PRICE_SOURCES)[number];
export const PRICE_SOURCE_LABELS: Record<SupplierPriceSource, string> = {
  QUOTATION: 'Quotation',
  MANUAL: 'Manual',
  PURCHASE_ORDER: 'Purchase Order',
};

// One quantity break of a supplier's price: ordering at least this much of the supplier item's unit brings the unit
// price to this
export interface PriceScale {
  fromQty: number;
  unitPrice: CurrencyValue;
}

export interface SupplierItemPriceRow {
  id: string;
  supplierItemId: string;
  purchasingOrganizationId: string;
  siteId: string | null;
  siteName: string | null;
  siteCode: string | null;
  unitPrice: CurrencyValue;
  mrpId: string | null;
  mrp: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  scales: PriceScale[];
  validFrom: string;
  validTo: string | null;
  source: SupplierPriceSource;
  // Set when a quotation posted the price; it then changes only through the quotation
  quotationId: string | null;
  note: string | null;
  createdAt: string;
}

// A stretch of days one price is the one a price line pays: the most specific in force then
export interface PriceTimelineSpan {
  priceId: string;
  from: string;
  to: string | null;
  unitPrice: CurrencyValue;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  scales: PriceScale[];
  // Whether the price is the site's own (else the one for all its sites) and the MRP's own (else the one for any MRP)
  isSiteOwn: boolean;
  isMrpOwn: boolean;
  source: SupplierPriceSource;
  validFrom: string;
  validTo: string | null;
  // The price's own MRP and site (null: any MRP, every site), and the quotation that posted it, through which alone it
  // then changes
  mrpId: string | null;
  siteId: string | null;
  quotationId: string | null;
}

// A supplier item's price line at the site — for one MRP, or for any — with the price it pays over time
export interface PriceTimelineRow {
  key: string;
  supplierItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  // The MRP the line is for when the table shows one line per MRP; null for the price for any MRP
  mrpId: string | null;
  mrp: CurrencyValue | null;
  priceOnAsOf: CurrencyValue | null;
  spans: PriceTimelineSpan[];
}

export type PriceTimelineTableResponse = TableResponse<PriceTimelineRow>;

export interface PriceWindow {
  id: string;
  unitPrice: CurrencyValue;
  validFrom: string;
  validTo: string | null;
}

export interface PriceTimeline {
  current: PriceWindow | null;
  previous: PriceWindow | null;
  next: PriceWindow | null;
  windows: PriceWindow[];
}

// One supplier item's standing for an inventory item at a site on a date: the price in force per its own unit and per
// the item's primary unit, what its scheme makes it cost, and how it last moved
export interface ItemSupplierPriceComparisonRow {
  supplierItemId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  quotedUomSymbol: string;
  isPreferred: boolean;
  currentPrice: CurrencyValue | null;
  currentFrom: string | null;
  currentTo: string | null;
  effectivePrice: CurrencyValue | null;
  pricePerPrimary: CurrencyValue | null;
  effectivePricePerPrimary: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  mrp: CurrencyValue | null;
  previousPrice: CurrencyValue | null;
  changePercent: number | null;
  priceCount: number;
}

export type ItemSupplierPriceComparisonTableResponse = TableResponse<ItemSupplierPriceComparisonRow>;

// Each window carries its own currency; a supplier can requote an item in another of its currencies
export interface SitePriceLine extends PriceTimeline {
  siteId: string;
  siteName: string;
}

export interface SupplierItemPriceHistory {
  currency: CurrencyCode | null;
  lines: SitePriceLine[];
}

const supplierItemPriceFields = {
  siteId: z.uuid().optional(),
  unitPrice: zodCurrencyField({ required: 'Unit price is required', positive: true }),
  mrpId: z.uuid().optional(),
  schemeBuyQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  schemeFreeQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  validFrom: z.string({ error: 'Valid from is required' }).min(1, 'Valid from is required'),
  validTo: z.string().nullable().optional(),
  note: z.string().max(500, 'Note must be at most 500 characters'),
};

const validToAfterValidFrom = {
  check: (data: { validFrom: string; validTo?: string | null }) =>
    !data.validTo || new Date(data.validTo) >= new Date(data.validFrom),
  params: { message: 'Valid to must be on or after valid from', path: ['validTo'] },
};

// A price's quantity breaks as its form holds them: each from its own quantity, at a price above zero; a break just
// added holds no quantity yet
export const priceScalesField = z
  .array(
    z.object({
      fromQty: zodNumericField({ nullable: true, positive: true }),
      unitPrice: zodCurrencyField({ required: 'Price is required', positive: true }),
    }),
  )
  .superRefine((scales, ctx) => {
    scales.forEach((scale, index) => {
      if (scale.fromQty === null) {
        ctx.addIssue({ code: 'custom', path: [index, 'fromQty'], message: 'Quantity is required' });
      } else if (scales.findIndex((other) => other.fromQty === scale.fromQty) !== index) {
        ctx.addIssue({ code: 'custom', path: [index, 'fromQty'], message: 'Another break starts at this quantity' });
      }
    });
  });

// The breaks a price form holds, as the API takes them
export function priceScalesPayload(
  scales: { fromQty: number | null; unitPrice?: CurrencyValue }[],
  currency: CurrencyCode,
): PriceScale[] {
  return scales.flatMap((scale) =>
    scale.fromQty !== null && scale.unitPrice
      ? [{ fromQty: scale.fromQty, unitPrice: { ...scale.unitPrice, currency } }]
      : [],
  );
}

// Where a price applies: at every site of the purchasing organization, or at one of them
export const PriceAppliesToValues = { EVERY_SITE: 'EVERY_SITE', ONE_SITE: 'ONE_SITE' } as const;
export type PriceAppliesTo = (typeof PriceAppliesToValues)[keyof typeof PriceAppliesToValues];

export const PRICE_APPLIES_TO_OPTIONS: { value: PriceAppliesTo; label: string }[] = [
  { value: PriceAppliesToValues.EVERY_SITE, label: 'Every site' },
  { value: PriceAppliesToValues.ONE_SITE, label: 'One site' },
];

export const addSupplierItemPriceSchema = z
  .object({
    supplierItemId: z.uuid('Item is required'),
    appliesTo: z.enum(PriceAppliesToValues),
    ...supplierItemPriceFields,
    scales: priceScalesField,
  })
  .refine(validToAfterValidFrom.check, validToAfterValidFrom.params)
  .refine((data) => data.appliesTo === PriceAppliesToValues.EVERY_SITE || !!data.siteId, {
    message: 'Site is required',
    path: ['siteId'],
  });

export const updateSupplierItemPriceSchema = z.object({
  unitPrice: zodCurrencyField({ required: 'Unit price is required', positive: true }),
  mrpId: z.uuid().optional(),
  schemeBuyQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  schemeFreeQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  scales: priceScalesField,
  validTo: z.string().nullish(),
});

export type AddSupplierItemPriceFormData = z.infer<typeof addSupplierItemPriceSchema>;
export type UpdateSupplierItemPriceFormData = z.infer<typeof updateSupplierItemPriceSchema>;

export const PurchasingDataScopeValues = {
  SITE: 'SITE',
  PURCHASING_ORG: 'PURCHASING_ORG',
  ORG: 'ORG',
} as const;
export type PurchasingDataScope = (typeof PurchasingDataScopeValues)[keyof typeof PurchasingDataScopeValues];

export const PURCHASING_DATA_SCOPE_LABELS: Record<PurchasingDataScope, string> = {
  SITE: 'Site',
  PURCHASING_ORG: 'Purchasing org',
  ORG: 'Organization',
};

export const PurchasingDataSetHereValues = {
  YES: 'YES',
  NO: 'NO',
} as const;
export type PurchasingDataSetHere = (typeof PurchasingDataSetHereValues)[keyof typeof PurchasingDataSetHereValues];

export const PURCHASING_DATA_SET_HERE_LABELS: Record<PurchasingDataSetHere, string> = {
  YES: 'Set here',
  NO: 'Inherited',
};

export interface SupplierItemPurchasingDataRow {
  supplierItemId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  // The item's display unit
  displayUomId: string;
  displayUomSymbol: string;
  supplierItemCode: string | null;
  // What the supplier calls the item; null when it has not named it
  supplierItemName: string | null;
  // The site the values are in force at
  siteId: string;
  // The price in force today in the purchasing org at the site: the site's own, else the one for all its sites
  unitPrice: CurrencyValue | null;
  // The same price per the item's display unit; equal to unitPrice when the supplier sells in that unit, null without a
  // price or a conversion
  displayUnitPrice: CurrencyValue | null;
  leadTimeDays: number | null;
  leadTimeScope: PurchasingDataScope;
  leadTimeScopeName: string;
  minOrderQuantity: number | null;
  minOrderScope: PurchasingDataScope;
  minOrderScopeName: string;
  // What each value falls back to when the site sets none, and where that comes from
  fallbackLeadTimeDays: number | null;
  fallbackLeadTimeScope: PurchasingDataScope;
  fallbackLeadTimeScopeName: string;
  fallbackMinOrderQuantity: number | null;
  fallbackMinOrderScope: PurchasingDataScope;
  fallbackMinOrderScopeName: string;
  hasOwnValues: boolean;
}

export type SupplierItemPurchasingDataTableResponse = TableResponse<SupplierItemPurchasingDataRow>;

// The site's own lead time and minimum order for a supplier item in a purchasing org serving it; null follows the
// purchasing org's for every site
export interface SetSitePurchasingDataPayload {
  purchasingOrganizationId: string;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
}

export interface DeleteSitePurchasingDataPayload {
  purchasingOrganizationId: string;
}

// A supplier item at one site, or at every site when siteId is null
export interface PurchasingDataTarget {
  supplierItemId: string;
  siteId: string | null;
}

export interface BulkSetSupplierItemPurchasingDataPayload {
  targets: PurchasingDataTarget[];
  leadTimeDays?: number | null;
  minOrderQuantity?: number | null;
}

export interface DeleteSupplierItemPurchasingDataPayload {
  targets: PurchasingDataTarget[];
}

export const setPurchasingDataLeadTimeSchema = z.object({ leadTimeDays: leadTimeDaysField });
export const setPurchasingDataMinOrderSchema = z.object({ minOrderQuantity: zodNumericField({ positive: true }) });

export type SetPurchasingDataLeadTimeFormData = z.infer<typeof setPurchasingDataLeadTimeSchema>;
export type SetPurchasingDataMinOrderFormData = z.infer<typeof setPurchasingDataMinOrderSchema>;

export const setPurchasingDataEverySiteSchema = z
  .object({
    leadTimeDays: leadTimeDaysField.optional(),
    minOrderQuantity: zodNumericField({ positive: true }).optional(),
  })
  .refine((data) => data.leadTimeDays !== undefined || data.minOrderQuantity !== undefined, {
    message: 'Set a lead time or a minimum order',
    path: ['leadTimeDays'],
  });

export type SetPurchasingDataEverySiteFormData = z.infer<typeof setPurchasingDataEverySiteSchema>;

export const supplierItemPurchasingDataSchema = z.object({
  leadTimeDays: clearableLeadTimeDaysField,
  minOrderQuantity: zodNumericField({ positive: true, nullable: true }).optional(),
});

export type SupplierItemPurchasingDataFormData = z.infer<typeof supplierItemPurchasingDataSchema>;

export interface SetSupplierItemPurchasingDataPayload {
  siteId?: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
}

export interface AddSupplierItemPricePayload {
  siteId?: string;
  unitPrice: CurrencyValue;
  mrpId?: string;
  schemeBuyQty?: number;
  schemeFreeQty?: number;
  scales?: PriceScale[];
  validFrom: string;
  validTo?: string | null;
  note?: string;
}

export interface UpdateSupplierItemPricePayload {
  unitPrice?: CurrencyValue;
  mrpId?: string | null;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  scales?: PriceScale[];
  validTo?: string | null;
}

export interface UpdateSupplierItemPriceVars {
  priceId: string;
  data: UpdateSupplierItemPricePayload;
}

export interface PriceHistoryLine {
  id: string;
  supplierId: string;
  label: string;
  current: PriceWindow | null;
  previous: PriceWindow | null;
  next: PriceWindow | null;
  windows: PriceWindow[];
}

export interface InventoryItemPriceHistory {
  currency: CurrencyCode | null;
  lines: PriceHistoryLine[];
}

const pickerAmount = z.object({ currency: zodCurrencyCode(), value: z.string() });

// A supplier's price for an item in a picker: the unit price below its first quantity break, the breaks with the lowest
// and highest price across them, and what one unit costs at the quantity asked for (null when none was)
export const supplierItemPriceSchema = z.object({
  unitPrice: pickerAmount,
  uomId: z.string(),
  uomSymbol: z.string(),
  schemeBuyQty: z.number().nullable(),
  schemeFreeQty: z.number().nullable(),
  scales: z.array(z.object({ fromQty: z.number(), unitPrice: pickerAmount })),
  lowestUnitPrice: pickerAmount,
  highestUnitPrice: pickerAmount,
  quantityUnitPrice: pickerAmount.nullable(),
  // The purchase order the price is read from when the supplier has no price in force and this is what the site
  // last ordered the item at; null for a price in force
  lastOrder: z.object({ purchaseOrderId: z.string(), poNumber: z.string(), orderDate: z.string() }).nullable(),
});

export type LastOrderRef = NonNullable<SupplierItemPrice['lastOrder']>;
export type SupplierItemPrice = z.infer<typeof supplierItemPriceSchema>;

// Where a supplier picker's price for an item comes from: the supplier's own price for it, or — for one of our sites —
// the catalog its company sells to our other sites from
export const SupplierPickerPriceSourceValues = {
  SUPPLIER_ITEM: 'SUPPLIER_ITEM',
  LAST_ORDER: 'LAST_ORDER',
  CATALOG: 'CATALOG',
} as const;
export type SupplierPickerPriceSource =
  (typeof SupplierPickerPriceSourceValues)[keyof typeof SupplierPickerPriceSourceValues];

// What a supplier picker's options carry, as select-api/suppliers and select-api/site-suppliers return them: the terms
// in force, and in priced mode whether it supplies the picker's item, its price today in the picker's
// unit (null when it has none there) and the units it sells the item in (null when set up in none)
export interface SupplierSelectFields {
  code: string;
  partyId: string;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  defaultPaymentTermId: string;
  paymentTermId: string | null;
  paymentTermName: string | null;
  purchasingBlocked: boolean;
  isActive: boolean;
  suppliesItem: boolean;
  isPreferred: boolean;
  itemPrice: SupplierItemPrice | null;
  itemPriceSource: SupplierPickerPriceSource;
  // Why one of our sites has no catalog price for the item; null otherwise
  itemPriceNote: string | null;
  // What its freight and customs add to the item at the quantity asked for; null when none apply or none was asked
  itemDeliveryCost: SupplierPickerDeliveryCost | null;
  // Its lead time for the picker's item at the site; null when it has none set or does not sell the item
  leadTimeDays: number | null;
  soldUomIds: string[] | null;
  supplyingSite: SupplyingSite | null;
}

// A supplier's currencies with its default first — the one a currency field lands on when the list changes
export function currenciesDefaultFirst(
  supplier: Pick<SupplierSelectFields, 'currencyCode' | 'currencyCodes'>,
): CurrencyCode[] {
  return [supplier.currencyCode, ...supplier.currencyCodes.filter((code) => code !== supplier.currencyCode)];
}

export type SupplierItemSelectSource = 'id' | 'name' | 'tracking' | 'categoryId';

export type SupplierItemSelectSort = 'name' | 'sku';

// A supplier item picker's mode: priced lists the items with the price in force; plain lists one supplier's items and
// units, with no price
export const SupplierItemPickerModeValues = {
  PRICED: 'priced',
  PLAIN: 'plain',
  QUOTATION: 'quotation',
} as const;

export interface SupplierItemSelectFields {
  inventoryItemId: string;
  uomId: string;
  symbol: string;
  allowDecimal: boolean;
  minOrderQuantity: number | null;
  unitPrice: string | null;
  currencyCode: CurrencyCode | null;
  schemeBuyQty: string | null;
  schemeFreeQty: string | null;
  hasScheme: boolean;
}

// A supplier picker's mode: plain lists the suppliers; priced lists them for an item — whether each supplies it, its
// price today in the picker's unit (pricedUomId, or a header filter of that name) and the units it sells it in
export type SupplierSelectSource = 'id' | 'displayName' | 'code' | 'currencyCode';

export type SupplierSelectSort = 'displayName' | 'code';

export type LeSupplierSelectFields = Pick<
  SupplierSelectFields,
  | 'code'
  | 'partyId'
  | 'currencyCode'
  | 'currencyCodes'
  | 'paymentTermName'
  | 'purchasingBlocked'
  | 'suppliesItem'
  | 'supplyingSite'
>;

export type PricedLeSupplierSelectFields = LeSupplierSelectFields &
  Pick<
    SupplierSelectFields,
    | 'isPreferred'
    | 'soldUomIds'
    | 'itemPrice'
    | 'itemPriceSource'
    | 'itemPriceNote'
    | 'itemDeliveryCost'
    | 'leadTimeDays'
  >;

export type SiteSupplierSelectSource = 'id' | 'displayName' | 'code';

export type SiteSupplierSelectSort = 'displayName' | 'code';

export type SiteSupplierSelectFields = Pick<
  SupplierSelectFields,
  | 'code'
  | 'currencyCode'
  | 'currencyCodes'
  | 'paymentTermId'
  | 'paymentTermName'
  | 'purchasingBlocked'
  | 'isActive'
  | 'suppliesItem'
  | 'supplyingSite'
>;

export type PricedSiteSupplierSelectFields = SiteSupplierSelectFields &
  Pick<
    SupplierSelectFields,
    | 'isPreferred'
    | 'soldUomIds'
    | 'itemPrice'
    | 'itemPriceSource'
    | 'itemPriceNote'
    | 'itemDeliveryCost'
    | 'leadTimeDays'
  >;

export const SupplierPickerModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
  ITEM: 'item',
  ENROLLABLE: 'enrollable',
} as const;

export interface PurchasingOrgSupplierSettingsRow {
  purchasingOrganizationId: string;
  purchasingOrganizationName: string;
  purchasingOrganizationCode: string;
  isActive: boolean;
  quotationsAddSupplierItems: boolean;
  purchaseOrdersAddSupplierItems: boolean;
  quotationsAddMrps: boolean;
  purchaseOrdersAddMrps: boolean;
}

export type PurchasingOrgRule =
  | 'quotationsAddSupplierItems'
  | 'purchaseOrdersAddSupplierItems'
  | 'quotationsAddMrps'
  | 'purchaseOrdersAddMrps';

export interface UpdatePurchasingOrgSupplierSettingsVars {
  purchasingOrganizationId: string;
  quotationsAddSupplierItems?: boolean;
  purchaseOrdersAddSupplierItems?: boolean;
  quotationsAddMrps?: boolean;
  purchaseOrdersAddMrps?: boolean;
}
