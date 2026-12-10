import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { IdentifierType } from './party-identifiers';

export const createSupplierSchema = z.object({
  partyId: z.uuid('Company or person is required'),
  code: zodCodeField({ max: 100 }),
  notes: z.string().max(500, 'Notes must be at most 500 characters'),
  purchasingBlocked: z.boolean(),
  postingBlocked: z.boolean(),
  isActive: z.boolean(),
});

export const updateSupplierSchema = z.object({
  code: zodCodeField({ max: 100 }),
  notes: z.string().max(500, 'Notes must be at most 500 characters'),
});

const siteIdsField = z.array(z.uuid(), { error: 'Select at least one site' }).min(1, 'Select at least one site');

const leadTimeDaysField = zodNumericField({ integer: true, min: 0, max: 365, maxMessage: 'At most 365 days' });

export const addSupplierItemSchema = z.object({
  inventoryItemId: z.uuid('Inventory item is required'),
  supplierItemCode: z.string().max(100),
  uomId: z.uuid('Unit of measure is required'),
  minOrderQuantity: zodNumericField({ positive: true }).optional(),
  defaultLeadTimeDays: leadTimeDaysField,
});

// Adds a supplier to an inventory item: the same terms as adding the item from the supplier, with the supplier and the
// sites that buy it picked
export const addInventoryItemSupplierSchema = addSupplierItemSchema
  .omit({ inventoryItemId: true })
  .extend({ supplierId: z.uuid('Supplier is required') });

export const updateSupplierItemSchema = z.object({
  supplierItemCode: z.string().max(100),
  uomId: z.uuid('Unit of measure is required'),
  minOrderQuantity: zodNumericField({ positive: true, nullable: true }).optional(),
  defaultLeadTimeDays: leadTimeDaysField,
});

export const setSupplierSiteItemPreferredSchema = z.object({
  siteIds: siteIdsField,
  isPreferred: z.boolean(),
});

export type SetSupplierSiteItemPreferredFormData = z.infer<typeof setSupplierSiteItemPreferredSchema>;

export const setSupplierItemMinOrderSchema = z.object({
  minOrderQuantity: zodNumericField({ positive: true, nullable: true }).optional(),
});

export type SetSupplierItemMinOrderFormData = z.infer<typeof setSupplierItemMinOrderSchema>;

export const setSupplierItemDefaultLeadTimeSchema = z.object({
  defaultLeadTimeDays: leadTimeDaysField,
});

export type SetSupplierItemDefaultLeadTimeFormData = z.infer<typeof setSupplierItemDefaultLeadTimeSchema>;

export type CreateSupplierFormData = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierFormData = z.infer<typeof updateSupplierSchema>;
export type AddSupplierItemFormData = z.infer<typeof addSupplierItemSchema>;
export type AddInventoryItemSupplierFormData = z.infer<typeof addInventoryItemSupplierSchema>;
export type UpdateSupplierItemFormData = z.infer<typeof updateSupplierItemSchema>;

export interface CreateSupplierPayload {
  partyId: string;
  code: string;
  notes: string | null;
  purchasingBlocked: boolean;
  postingBlocked: boolean;
  isActive: boolean;
}

export interface UpdateSupplierPayload {
  code: string;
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
  uomId: string;
  minOrderQuantity?: number;
  defaultLeadTimeDays: number;
}

export interface UpdateSupplierItemPayload {
  supplierItemCode: string | null;
  uomId: string;
  minOrderQuantity: number | null;
  defaultLeadTimeDays: number;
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
  defaultLeadTimeDays: number;
}

export interface AddInventoryItemSupplierPayload {
  supplierId: string;
  supplierItemCode?: string;
  uomId: string;
  minOrderQuantity?: number;
  defaultLeadTimeDays: number;
}

export type SuppliersTableResponse = TableResponse<SupplierData>;
export type SupplierItemsTableResponse = TableResponse<SupplierItemData>;

// What creating a supplier returns
export interface CreatedSupplier {
  id: string;
  code: string;
}

// A supplier of the organization; its blocks stop buying in every purchasing organization and posting in every legal
// entity
export interface SupplierData {
  id: string;
  partyId: string;
  partyName: string;
  code: string;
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

export const SUPPLIER_PARTY_TYPE_OPTIONS: { value: SupplierPartyType; label: string }[] = [
  { value: SupplierPartyTypeValues.COMPANY, label: 'Company' },
  { value: SupplierPartyTypeValues.PERSON, label: 'Person' },
];

export interface SupplierItemData {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  // The least the supplier sells per order, in the item's unit
  minOrderQuantity: number | null;
  // Days from order to delivery, which every purchasing org follows unless it sets its own
  defaultLeadTimeDays: number;
  siteCount: number;
  // Sites where this supplier is the preferred one for the item
  preferredSiteCount: number;
}

// A supplier item on its page: an item with any price can neither be deleted nor change its unit
export interface SupplierItemDetail extends SupplierItemData {
  priceCount: number;
  pricedPurchasingOrgCount: number;
  canDelete: boolean;
}

// A site's source list entry for a supplier item, and the lead time, minimum order and price in force in the purchasing
// org it buys through
export interface SupplierSiteItemTerms {
  supplierSiteItemId: string | null;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  leadTimeDays: number;
  minOrderQuantity: number | null;
  unitPrice: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
}

// A supplier item as the session site buys it: the supplier's item with the site's terms and its price in force there
export interface SupplierSiteItemData extends SupplierSiteItemTerms {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  defaultLeadTimeDays: number;
}

export type SupplierSiteItemDetail = SupplierSiteItemData;

// How many rows each tab of a supplier item's page lists: the sites it is set up at and its prices, as far as the
// workspace reads them
export interface SupplierItemCounts {
  siteItemCount: number;
  priceCount: number;
}

export interface InventoryItemSupplierData extends SupplierSiteItemTerms {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  // Sites the supplier item is set up at
  siteCount: number;
}

export type InventoryItemSuppliersTableResponse = TableResponse<InventoryItemSupplierData>;

export interface SupplierDetail extends SupplierData {
  partyType: SupplierPartyType;
  partyTaxId: string | null;
  partyTaxIdType: IdentifierType | null;
  // Whether the party holds an active GSTIN or VAT registration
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

export const PriceValidityValues = {
  IN_FORCE: 'IN_FORCE',
  SCHEDULED: 'SCHEDULED',
  ENDED: 'ENDED',
} as const;
export type PriceValidity = (typeof PriceValidityValues)[keyof typeof PriceValidityValues];
export const PRICE_VALIDITY_LABELS: Record<PriceValidity, string> = {
  IN_FORCE: 'In force',
  SCHEDULED: 'Scheduled',
  ENDED: 'Ended',
};

export const PriceAppliesToValues = {
  EVERY_SITE: 'EVERY_SITE',
  ONE_SITE: 'ONE_SITE',
} as const;
export type PriceAppliesTo = (typeof PriceAppliesToValues)[keyof typeof PriceAppliesToValues];
export const PRICE_APPLIES_TO_LABELS: Record<PriceAppliesTo, string> = {
  EVERY_SITE: 'All sites',
  ONE_SITE: 'One site',
};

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
  validFrom: string;
  validTo: string | null;
  source: SupplierPriceSource;
  // Set when a quotation posted the price; it then changes only through the quotation
  quotationId: string | null;
  note: string | null;
  createdAt: string;
}

// A price row of one of the supplier's items in the supplier-wide prices table
export interface SupplierPriceRow extends SupplierItemPriceRow {
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
}

export type SupplierPricesTableResponse = TableResponse<SupplierPriceRow>;

// A price row of one supplier for an inventory item, with the supplier and the unit the price is per
export interface ItemSupplierPriceRow extends Omit<SupplierItemPriceRow, 'siteName' | 'siteCode'> {
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  uomSymbol: string;
}

export type ItemSupplierPricesTableResponse = TableResponse<ItemSupplierPriceRow>;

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

export const addSupplierItemPriceSchema = z
  .object({ supplierItemId: z.uuid('Item is required'), ...supplierItemPriceFields })
  .refine(validToAfterValidFrom.check, validToAfterValidFrom.params);

export const updateSupplierItemPriceSchema = z.object({
  unitPrice: zodCurrencyField({ required: 'Unit price is required', positive: true }),
  mrpId: z.uuid().optional(),
  schemeBuyQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  schemeFreeQty: zodNumericField({ integer: true, positive: true, nullable: true }).optional(),
  validTo: z.string().optional(),
});

export type AddSupplierItemPriceFormData = z.infer<typeof addSupplierItemPriceSchema>;
export type UpdateSupplierItemPriceFormData = z.infer<typeof updateSupplierItemPriceSchema>;

export interface SupplierSiteItemRow {
  id: string;
  supplierItemId: string;
  legalEntityId: string;
  siteId: string;
  inventoryItemId: string;
  siteName: string;
  siteCode: string;
  purchasingOrganizationId: string;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  createdAt: string;
}

// A source list entry of one of the supplier's items, with the lead time and minimum order in force at its site
export interface SupplierSourceListRow extends SupplierSiteItemRow {
  inventoryItemName: string;
  uomSymbol: string;
  leadTimeDays: number;
  minOrderQuantity: number | null;
  supplierItemsRequired: boolean | null;
  siteSupplierItemsRequired: boolean;
}

export type SupplierSourceListTableResponse = TableResponse<SupplierSourceListRow>;

const sourceValidityAfterStart = {
  check: (data: { validFrom?: string | null; validTo?: string | null }) =>
    !data.validFrom || !data.validTo || data.validTo >= data.validFrom,
  params: { message: 'Valid to must be on or after valid from', path: ['validTo'] },
};

const sourceListFields = {
  isPreferred: z.boolean(),
  isBlocked: z.boolean(),
  validFrom: z.string().nullable().optional(),
  validTo: z.string().nullable().optional(),
};

export const addSupplierSiteItemSchema = z
  .object({ supplierItemId: z.uuid('Item is required'), siteId: z.uuid('Site is required'), ...sourceListFields })
  .refine(sourceValidityAfterStart.check, sourceValidityAfterStart.params);

export const updateSupplierSiteItemSchema = z
  .object(sourceListFields)
  .refine(sourceValidityAfterStart.check, sourceValidityAfterStart.params);

export type AddSupplierSiteItemFormData = z.infer<typeof addSupplierSiteItemSchema>;
export type UpdateSupplierSiteItemFormData = z.infer<typeof updateSupplierSiteItemSchema>;

export interface AddSupplierSiteItemPayload {
  siteId: string;
  isPreferred?: boolean;
  isBlocked?: boolean;
  validFrom?: string | null;
  validTo?: string | null;
}

export interface UpdateSupplierSiteItemPayload {
  isPreferred?: boolean;
  isBlocked?: boolean;
  validFrom?: string | null;
  validTo?: string | null;
}

// A supplier item's own lead time and minimum order in the purchasing org beside the organization defaults
export interface SupplierItemPurchasingData {
  supplierItemId: string;
  siteId: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  defaultLeadTimeDays: number;
  defaultMinOrderQuantity: number | null;
}

export const supplierItemPurchasingDataSchema = z.object({
  leadTimeDays: zodNumericField({
    integer: true,
    min: 0,
    max: 365,
    maxMessage: 'At most 365 days',
    nullable: true,
  }).optional(),
  minOrderQuantity: zodNumericField({ positive: true, nullable: true }).optional(),
});

export type SupplierItemPurchasingDataFormData = z.infer<typeof supplierItemPurchasingDataSchema>;

export interface SetSupplierItemPurchasingDataPayload {
  siteId?: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
}

export interface UpdateSupplierSiteItemVars {
  supplierSiteItemId: string;
  data: UpdateSupplierSiteItemPayload;
}

export interface BulkSetSupplierSiteItemPreferredPayload {
  supplierItemIds: string[];
  siteIds: string[];
  isPreferred: boolean;
}

export interface AddSupplierItemPricePayload {
  siteId?: string;
  unitPrice: CurrencyValue;
  mrpId?: string;
  schemeBuyQty?: number;
  schemeFreeQty?: number;
  validFrom: string;
  validTo?: string | null;
  note?: string;
}

export interface UpdateSupplierItemPricePayload {
  unitPrice?: CurrencyValue;
  mrpId?: string | null;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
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

export const supplierItemPriceSchema = z.object({
  unitPrice: z.object({ currency: zodCurrencyCode(), value: z.string() }),
  uomId: z.string(),
  uomSymbol: z.string(),
  schemeBuyQty: z.number().nullable(),
  schemeFreeQty: z.number().nullable(),
});
export type SupplierItemPrice = z.infer<typeof supplierItemPriceSchema>;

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
  itemPrice: SupplierItemPrice | null;
  soldUomIds: string[] | null;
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
  'code' | 'partyId' | 'currencyCode' | 'currencyCodes' | 'paymentTermName' | 'purchasingBlocked' | 'suppliesItem'
>;

export type PricedLeSupplierSelectFields = LeSupplierSelectFields &
  Pick<SupplierSelectFields, 'soldUomIds' | 'itemPrice'>;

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
>;

export type PricedSiteSupplierSelectFields = SiteSupplierSelectFields &
  Pick<SupplierSelectFields, 'soldUomIds' | 'itemPrice'>;

export const SupplierPickerModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
} as const;

// Picks which of the supplier company's contacts takes its orders
export const addSupplierOrderContactSchema = z.object({
  personId: z.uuid('Contact is required'),
});

export type AddSupplierOrderContactFormData = z.infer<typeof addSupplierOrderContactSchema>;

export interface AddSupplierOrderContactVars {
  supplierId: string;
  personId: string;
}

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
