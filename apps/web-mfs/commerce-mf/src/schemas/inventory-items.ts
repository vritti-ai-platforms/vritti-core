import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField } from '@vritti/quantum-ui/zod';
import type { ItemFigureEntries, ItemFiguresFormData, MeasureFigures } from './measures';
import type { ReplenishmentMethod, SiteItemStatus } from './site-items';

const INVENTORY_ITEM_TYPES = ['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'] as const;

export const createOrgInventoryItemSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  sku: zodCodeField({ max: 100 }),
  type: z.enum(INVENTORY_ITEM_TYPES),
  tracking: z.enum(['QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL']),
  categoryId: z.uuid('Category is required'),
  description: z.string().optional(),
  uomId: z.uuid('Unit of measure is required'),
  cascadeUnits: z.boolean(),
  pickStrategy: z.enum(['NONE', 'FIFO', 'FEFO']).optional(),
  commodityCode: z.string().max(20).optional(),
  taxClassId: z.uuid('Tax class is required'),
  createOffering: z.boolean(),
});

export const updateOrgInventoryItemSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  sku: zodCodeField({ max: 100 }).optional(),
  type: z.enum(INVENTORY_ITEM_TYPES).optional(),
  description: z.string().nullable().optional(),
  categoryId: z.uuid('Category is required').optional(),
  uomId: z.uuid('Unit of measure is required').optional(),
  displayUomId: z.uuid('Display unit is required').optional(),
  cascadeUnits: z.boolean().optional(),
  pickStrategy: z.enum(['NONE', 'FIFO', 'FEFO']).optional(),
  commodityCode: z.string().max(20).nullable().optional(),
  taxClassId: z.uuid('Tax class is required').optional(),
});

export type CreateOrgInventoryItemFormData = z.infer<typeof createOrgInventoryItemSchema>;
export type UpdateOrgInventoryItemFormData = z.infer<typeof updateOrgInventoryItemSchema>;
export type UpdateOrgInventoryItemPayload = UpdateOrgInventoryItemFormData & Partial<ItemFiguresFormData>;
export type SiteStockTableResponse = TableResponse<SiteStockTableItemData>;
export type InventoryItemTableResponse = TableResponse<InventoryItemData>;

export type InventoryItemType = (typeof INVENTORY_ITEM_TYPES)[number];

export const InventoryItemTypeValues = {
  RAW_MATERIAL: 'RAW_MATERIAL',
  SEMI_FINISHED: 'SEMI_FINISHED',
  FINISHED_GOOD: 'FINISHED_GOOD',
  PACKAGING: 'PACKAGING',
  CONSUMABLE: 'CONSUMABLE',
} as const;

export const inventoryItemTypeConfig: Record<
  InventoryItemType,
  { label: string; variant: 'secondary' | 'outline' | 'default' }
> = {
  RAW_MATERIAL: { label: 'Raw Material', variant: 'secondary' },
  SEMI_FINISHED: { label: 'Semi-Finished', variant: 'outline' },
  FINISHED_GOOD: { label: 'Finished Good', variant: 'default' },
  PACKAGING: { label: 'Packaging', variant: 'outline' },
  CONSUMABLE: { label: 'Consumable', variant: 'secondary' },
};

export const inventoryItemTypeOptions: { value: InventoryItemType; label: string }[] = [
  { value: 'RAW_MATERIAL', label: 'Raw Material' },
  { value: 'SEMI_FINISHED', label: 'Semi-Finished' },
  { value: 'FINISHED_GOOD', label: 'Finished Good' },
  { value: 'PACKAGING', label: 'Packaging' },
  { value: 'CONSUMABLE', label: 'Consumable' },
];

export const InventoryTrackingValues = {
  QUANTITY: 'QUANTITY',
  LOT: 'LOT',
  SERIAL: 'SERIAL',
  LOT_SERIAL: 'LOT_SERIAL',
} as const;

export type InventoryTracking = (typeof InventoryTrackingValues)[keyof typeof InventoryTrackingValues];

export const inventoryTrackingConfig: Record<
  InventoryTracking,
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' | 'success' }
> = {
  QUANTITY: { label: 'Quantity', variant: 'outline' },
  LOT: { label: 'Lot', variant: 'secondary' },
  SERIAL: { label: 'Serial', variant: 'default' },
  LOT_SERIAL: { label: 'Lot + Serial', variant: 'default' },
};

export const InventoryPickStrategyValues = {
  NONE: 'NONE',
  FIFO: 'FIFO',
  FEFO: 'FEFO',
} as const;

export type InventoryPickStrategy = (typeof InventoryPickStrategyValues)[keyof typeof InventoryPickStrategyValues];

// How many rows each tab of the org's inventory item detail page lists
export interface OrgInventoryItemCounts {
  conversionCount: number;
  mrpCount: number;
  supplierCount: number;
}

// How many rows each listing tab of a legal entity's inventory item detail page holds
export interface LeInventoryItemCounts {
  supplierCount: number;
  siteCount: number;
  mrpCount: number;
}

// How many rows each listing tab of a site's inventory item detail page holds
export interface SiteInventoryItemCounts {
  stockLevelCount: number;
  lotCount: number;
  locationCount: number;
  supplierCount: number;
  priceCount: number;
  movementCount: number;
  quantCount: number;
  sourcingRuleCount: number;
}

// What creating an inventory item returns
export interface CreatedInventoryItem {
  id: string;
  sku: string;
}

export interface InventoryItemData extends MeasureFigures {
  // The weight of the contents of one primary unit without its packaging, in grams
  netWeight: number | null;
  id: string;
  name: string;
  sku: string;
  type: InventoryItemType;
  tracking: InventoryTracking;
  pickStrategy: InventoryPickStrategy;
  categoryId: string;
  categoryName: string;
  description: string | null;
  uomId: string;
  uomSymbol: string;
  // How many decimals a quantity in the item's stock unit may have
  uomDecimals: number;
  displayUomId: string;
  displayUomSymbol: string;
  // Whether quantities break down through every pack between the display and primary unit
  cascadeUnits: boolean;
  taxClassId: string;
  taxClassName: string;
  commodityCode: string | null;
  defaultMrp: CurrencyValue | null;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

// An inventory item as its page shows it, its figures as they were entered
export interface InventoryItemDetailData extends InventoryItemData {
  figures: ItemFigureEntries;
}

// Where a site's on-hand quantity of an item sits: against its levels with a reorder point, only whether there is any
// with manual replenishment
export const StockStatusValues = {
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  BELOW_SAFETY_STOCK: 'BELOW_SAFETY_STOCK',
  REORDER: 'REORDER',
  HEALTHY: 'HEALTHY',
  OVER_MAX: 'OVER_MAX',
  IN_STOCK: 'IN_STOCK',
} as const;
export type StockStatus = (typeof StockStatusValues)[keyof typeof StockStatusValues];

// The site stock table's status filter options: whether the site carries an item at all, whether it has blocked
// buying it, whether it keeps no stock levels (manual replenishment), whether it needs ordering, each stock status, and
// the band between the safety stock and the reorder point on its own
export const StockStatusFilterValues = {
  AT_SITE: 'AT_SITE',
  NOT_AT_SITE: 'NOT_AT_SITE',
  BLOCKED: 'BLOCKED',
  NO_STOCK_LEVELS: 'NO_STOCK_LEVELS',
  NEEDS_ORDERING: 'NEEDS_ORDERING',
  BETWEEN_SAFETY_STOCK_AND_REORDER: 'BETWEEN_SAFETY_STOCK_AND_REORDER',
  ...StockStatusValues,
} as const;

export const stockStatusConfig: Record<
  StockStatus,
  { label: string; tip: string; variant: 'destructive' | 'warning' | 'success' | 'excess'; fill: string }
> = {
  [StockStatusValues.OUT_OF_STOCK]: {
    label: 'Out of Stock',
    tip: 'None on hand',
    variant: 'destructive',
    fill: 'bg-destructive',
  },
  [StockStatusValues.BELOW_SAFETY_STOCK]: {
    label: 'Below Safety Stock',
    tip: 'At or below the safety stock',
    variant: 'destructive',
    fill: 'bg-destructive',
  },
  [StockStatusValues.REORDER]: {
    label: 'Below Reorder',
    tip: 'At or below the reorder point',
    variant: 'warning',
    fill: 'bg-warning',
  },
  [StockStatusValues.HEALTHY]: {
    label: 'Healthy',
    tip: 'Above the reorder point and within the maximum stock',
    variant: 'success',
    fill: 'bg-success',
  },
  [StockStatusValues.OVER_MAX]: {
    label: 'Above Maximum',
    tip: 'Above the maximum stock',
    variant: 'excess',
    fill: 'bg-group-violet',
  },
  [StockStatusValues.IN_STOCK]: {
    label: 'In Stock',
    tip: 'Some on hand; replenished manually, so no levels are kept',
    variant: 'success',
    fill: 'bg-success',
  },
};

export const displayQuantitySchema: z.ZodType<DisplayQuantity> = z.object({
  primaryUomQty: z.number(),
  displayUomQty: z.number(),
  wholeDisplayUomQty: z.number(),
  remainderPrimaryUomQty: z.number(),
  displayUomSymbol: z.string(),
  primaryUomSymbol: z.string(),
  isPack: z.boolean(),
  breakdown: z.array(z.object({ qty: z.number(), symbol: z.string() })),
});

export const siteStockDisplaySchema = z.object({
  onHand: displayQuantitySchema.nullable(),
  safetyStock: displayQuantitySchema.nullable(),
  reorderPoint: displayQuantitySchema.nullable(),
  maxStock: displayQuantitySchema.nullable(),
  safetyStockGap: displayQuantitySchema.nullable(),
  reorderPointGap: displayQuantitySchema.nullable(),
  maxStockGap: displayQuantitySchema.nullable(),
  locations: z.array(
    z.object({
      locationId: z.string(),
      quantity: displayQuantitySchema,
      withSmaller: displayQuantitySchema,
    }),
  ),
  // What is on order — open on purchase orders (what our own sites shipped and is in transit included), still only
  // requested on open purchases, both together — what B2B orders to our other sites commit, where the stock lands once it
  // arrives and the commitments leave, and how much more then reaches the maximum; null where the site does not carry
  // the item
  inTransit: displayQuantitySchema.nullable(),
  onPo: displayQuantitySchema.nullable(),
  requested: displayQuantitySchema.nullable(),
  onOrder: displayQuantitySchema.nullable(),
  committed: displayQuantitySchema.nullable(),
  withOrders: displayQuantitySchema.nullable(),
  upToMax: displayQuantitySchema.nullable(),
});

export type SiteStockDisplay = z.infer<typeof siteStockDisplaySchema>;

export interface SiteStockData {
  stockStatus: StockStatus | null;
  replenishment: ReplenishmentMethod | null;
  onHand: number;
  stockValue: CurrencyValue;
  reorderPoint: number | null;
  safetyStock: number | null;
  maxStock: number | null;
  locations: SiteStockLocationData[];
  // Shipped by our own sites and not yet received (never on hand); open on purchase orders at the site, still only
  // requested on its open purchases, and still to ship on B2B orders to our other sites, in the primary unit
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  committedPrimaryQty: number;
  display: SiteStockDisplay;
}

export type InventoryItemSelectSource = 'id' | 'name' | 'sku' | 'tracking' | 'categoryId';

export type InventoryItemSelectSort = 'name' | 'sku';

export interface InventoryItemUnitFields {
  uomSymbol: string;
  decimals: number;
  tracking: InventoryTracking;
}

export interface InventoryItemFreeStockFields extends InventoryItemUnitFields {
  freeStock: number;
}

export interface DisplayUnitRatios {
  conversion: { primaryUomQty: number; uomQty: number } | null;
  displayUom: { symbol: string; baseUomQty: number; uomQty: number };
  primaryUom: { symbol: string; baseUomQty: number; uomQty: number };
  cascadeUnits: boolean;
  packs: { symbol: string; primaryUomQty: number; uomQty: number }[];
}

export interface SiteInventoryItemFields extends InventoryItemUnitFields {
  onHand: number;
  siteItemStatus: SiteItemStatus;
  blockedReason: string | null;
  replenishment: ReplenishmentMethod;
  safetyStock: number | null;
  reorderPoint: number | null;
  maxStock: number | null;
  stockStatus: StockStatus;
  stockValueMinor: string;
  stockValue: CurrencyValue;
  locations: SiteStockLocationData[];
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  committedPrimaryQty: number;
  displayUnitRatios: DisplayUnitRatios;
  display: SiteStockDisplay;
}

export interface SupplierSiteInventoryItemFields extends SiteInventoryItemFields {
  suppliedBySupplier: boolean;
  sourcingRulesRequired: boolean;
}

export const InventoryItemPickerModeValues = {
  PLAIN: 'plain',
  AT_SITE: 'atSite',
  FOR_SUPPLIER: 'forSupplier',
  QUOTATION: 'quotation',
} as const;

// The status context filter both stock tables share: the server widens a shortfall to every worse one, so Below Reorder
// also lists Below Safety Stock and Out of Stock, while Between Safety Stock and Reorder is that band alone
export const stockStatusFilterOptions = [
  { label: 'At Site', value: StockStatusFilterValues.AT_SITE },
  { label: 'Not at Site', value: StockStatusFilterValues.NOT_AT_SITE },
  { label: 'Purchasing Blocked', value: StockStatusFilterValues.BLOCKED },
  { label: 'No Stock Levels', value: StockStatusFilterValues.NO_STOCK_LEVELS },
  { label: 'Needs Purchase', value: StockStatusFilterValues.NEEDS_ORDERING },
  { label: stockStatusConfig.OUT_OF_STOCK.label, value: StockStatusFilterValues.OUT_OF_STOCK },
  { label: stockStatusConfig.BELOW_SAFETY_STOCK.label, value: StockStatusFilterValues.BELOW_SAFETY_STOCK },
  { label: 'Between Safety Stock and Reorder', value: StockStatusFilterValues.BETWEEN_SAFETY_STOCK_AND_REORDER },
  { label: stockStatusConfig.REORDER.label, value: StockStatusFilterValues.REORDER },
  { label: stockStatusConfig.HEALTHY.label, value: StockStatusFilterValues.HEALTHY },
  { label: stockStatusConfig.OVER_MAX.label, value: StockStatusFilterValues.OVER_MAX },
  { label: stockStatusConfig.IN_STOCK.label, value: StockStatusFilterValues.IN_STOCK },
];

// The status filter of the purchase item picker, which lists only the items the site carries and can buy: every option
// but whether it carries them at all and whether buying them is blocked
export const purchasableStatusFilterOptions = stockStatusFilterOptions.filter(
  (option) =>
    option.value !== StockStatusFilterValues.AT_SITE &&
    option.value !== StockStatusFilterValues.NOT_AT_SITE &&
    option.value !== StockStatusFilterValues.BLOCKED,
);

export interface SiteStockLocationData {
  locationId: string;
  locationName: string;
  locationPath: string;
  quantity: number;
  lotCount: number;
  earliestExpiry: string | null;
}

export interface SiteStockTableItemData extends InventoryItemData {
  atSite: boolean;
  siteItemStatus: SiteItemStatus | null;
  blockedReason: string | null;
  replenishment: ReplenishmentMethod | null;
  reorderPoint: number | null;
  safetyStock: number | null;
  maxStock: number | null;
  onHand: number;
  stockValue: CurrencyValue;
  stockStatus: StockStatus | null;
  locations: SiteStockLocationData[];
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  committedPrimaryQty: number;
  display: SiteStockDisplay;
  purchasingGroupId: string | null;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;
  // Whether the site can stop carrying the item: it carries it and nothing holds it here any more
  canDelete: boolean;
}

export interface InventoryItemStockData {
  locationId: string;
  locationName: string | null;
  locationPath: string | null;
  stockedQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export type InventoryItemLedgerType =
  | 'GOODS_RECEIPT'
  | 'OPENING_STOCK'
  | 'ORDER_RESERVE'
  | 'ORDER_DEDUCT'
  | 'ORDER_CANCEL'
  | 'ADJUSTMENT'
  | 'CONVERSION_INPUT'
  | 'CONVERSION_OUTPUT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN';

export interface InventoryItemLedgerData {
  id: string;
  type: InventoryItemLedgerType;
  quantity: number;
  // Whole pieces moved, for stock counted in pieces of its own weight
  packQty: number | null;
  packUomSymbol: string | null;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  notes: string | null;
  createdAt: string;
  display: Record<'quantity', DisplayQuantity | null>;
}

export type InventoryItemLedgerTableResponse = TableResponse<InventoryItemLedgerData>;

// Short labels for display, mirroring inventoryItemTypeConfig and inventoryTrackingConfig
export const inventoryPickStrategyConfig: Record<InventoryPickStrategy, { label: string; hint: string }> = {
  NONE: { label: 'None', hint: 'free pick' },
  FIFO: { label: 'FIFO', hint: 'oldest received first' },
  FEFO: { label: 'FEFO', hint: 'nearest expiry first' },
};

// Select options carry the hint alongside the label; derived so the two can never disagree
export const pickStrategyOptions = (Object.keys(inventoryPickStrategyConfig) as InventoryPickStrategy[]).map(
  (value) => ({
    value,
    label: `${inventoryPickStrategyConfig[value].label} — ${inventoryPickStrategyConfig[value].hint}`,
  }),
);

export const trackingOptions = [
  { value: InventoryTrackingValues.QUANTITY, label: 'Quantity — bulk fungible (e.g. office supplies)' },
  { value: InventoryTrackingValues.LOT, label: 'Lot — batch identity (mfg/expiry, lot #)' },
  { value: InventoryTrackingValues.SERIAL, label: 'Serial — per unit, no batch (e.g. IT assets, tools)' },
  { value: InventoryTrackingValues.LOT_SERIAL, label: 'Lot + Serial — per unit within batch (e.g. pharma)' },
];

// The inventory counterpart of a variant. No sku field — the server takes it from the variant.
export const createVariantInventoryItemSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  type: z.enum(INVENTORY_ITEM_TYPES),
  tracking: z.enum(['QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL']),
  pickStrategy: z.enum(['NONE', 'FIFO', 'FEFO']),
  categoryId: z.uuid('Category is required'),
  uomId: z.uuid('Unit is required'),
  description: z.string().max(500).optional(),
  commodityCode: z.string().max(20).optional(),
});

export type CreateVariantInventoryItemFormData = z.infer<typeof createVariantInventoryItemSchema>;
