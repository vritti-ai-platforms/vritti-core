import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { PRIMARY_UNIT_PLACEHOLDER, quantityPlaceholder } from '@vritti/quantum-ui/QuantityField';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { type NumericFieldOptions, z, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { InventoryItemType, SiteStockDisplay, SiteStockLocationData, StockStatus } from './inventory-items';
import {
  type PriceControl,
  type StartingValuation,
  type StartingValuationPayload,
  startingValuationFields,
  startingValuationIssue,
} from './item-valuation';

// Whether a site may buy an item it carries; a blocked item still receives, moves and sells the stock it has
export const SiteItemStatusValues = {
  ACTIVE: 'ACTIVE',
  BLOCKED: 'BLOCKED',
} as const;
export type SiteItemStatus = (typeof SiteItemStatusValues)[keyof typeof SiteItemStatusValues];

// How a site restocks an item: by hand, or when stock falls to its reorder point
export const ReplenishmentMethodValues = {
  MANUAL: 'MANUAL',
  REORDER_POINT: 'REORDER_POINT',
} as const;
export type ReplenishmentMethod = (typeof ReplenishmentMethodValues)[keyof typeof ReplenishmentMethodValues];

export const replenishmentConfig: Record<ReplenishmentMethod, { label: string; description: string }> = {
  [ReplenishmentMethodValues.REORDER_POINT]: {
    label: 'Reorder Point',
    description: 'Reorder when stock falls to the reorder point, up to the maximum stock',
  },
  [ReplenishmentMethodValues.MANUAL]: {
    label: 'Manual',
    description: 'Buy it when needed; no levels are kept',
  },
};

export const replenishmentOptions = [ReplenishmentMethodValues.REORDER_POINT, ReplenishmentMethodValues.MANUAL].map(
  (value) => ({ value, ...replenishmentConfig[value] }),
);

export interface InventoryItemSiteData {
  id: string;
  siteId: string;
  status: SiteItemStatus;
  blockedReason: string | null;
  blockedAt: string | null;
  replenishment: ReplenishmentMethod;
  safetyStock: number | null;
  reorderPoint: number | null;
  maxStock: number | null;
  sourcingRulesRequired: boolean;
  purchasingGroupId: string | null;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;
}

export interface SiteItemRowData {
  siteId: string;
  siteName: string;
  siteCode: string;
  atSite: boolean;
  siteItemId: string | null;
  siteItemStatus: SiteItemStatus | null;
  blockedReason: string | null;
  replenishment: ReplenishmentMethod | null;
  reorderPoint: number | null;
  safetyStock: number | null;
  maxStock: number | null;
  sourcingRulesRequired: boolean;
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
}

export type SiteItemsTableResponse = TableResponse<SiteItemRowData>;

export interface SiteItemCandidateRow {
  id: string;
  name: string;
  sku: string;
  type: InventoryItemType;
  categoryName: string;
  uomSymbol: string;
  uomDecimals: number;
}

export type SiteItemCandidatesTableResponse = TableResponse<SiteItemCandidateRow>;

// The levels entered so far, which bound one another, and the decimals the item's primary unit takes, unknown until an
// item is picked
export interface ReplenishmentBounds {
  safetyStock?: number | null;
  reorderPoint?: number | null;
  decimals: number | undefined;
}

export interface LevelBounds {
  min?: number;
  // The level must be above `min` rather than at least it
  minExclusive?: boolean;
  max?: number;
}

const WHOLE_PRIMARY_UNIT = `Must come to a whole number of ${PRIMARY_UNIT_PLACEHOLDER}`;

// An entered level above 0, the only kind that bounds the others
function enteredLevel(qty: number | null | undefined): number | undefined {
  return typeof qty === 'number' && Number.isFinite(qty) && qty > 0 ? qty : undefined;
}

// The bounds each level keeps, in the primary unit: the safety stock from 0 up to the reorder point, the reorder point
// at least the safety stock and above 0, and the maximum stock at least the reorder point (above 0 until there is one). QuantityField shows these and
// the schema checks the same ones
export function replenishmentLevelBounds({
  safetyStock,
  reorderPoint,
}: ReplenishmentBounds): Record<CandidateLevel, LevelBounds> {
  const safety = enteredLevel(safetyStock);
  const reorder = enteredLevel(reorderPoint);
  return {
    safetyStock: { min: 0, max: reorder },
    reorderPoint: safety === undefined ? { min: 0, minExclusive: true } : { min: safety },
    maxStock: reorder === undefined ? { min: 0, minExclusive: true } : { min: reorder },
  };
}

// Each level's rules: the bounds above with a message naming the level they come from, each with no more decimals than
// the unit takes
function levelRules(bounds: ReplenishmentBounds) {
  const safety = enteredLevel(bounds.safetyStock);
  const reorder = enteredLevel(bounds.reorderPoint);
  const limits = replenishmentLevelBounds(bounds);
  const precision = { decimals: bounds.decimals, integerMessage: WHOLE_PRIMARY_UNIT };
  return {
    safetyStock: {
      ...precision,
      ...limits.safetyStock,
      maxMessage:
        reorder === undefined ? undefined : `Must be at most the reorder point (${quantityPlaceholder(reorder)})`,
    },
    reorderPoint: {
      ...precision,
      ...limits.reorderPoint,
      minMessage:
        safety === undefined
          ? 'Must be more than 0'
          : `Must be at least the safety stock (${quantityPlaceholder(safety)})`,
    },
    maxStock: {
      ...precision,
      ...limits.maxStock,
      minMessage:
        reorder === undefined
          ? 'Must be more than 0'
          : `Must be at least the reorder point (${quantityPlaceholder(reorder)})`,
    },
  } satisfies Record<CandidateLevel, NumericFieldOptions>;
}

// A level a reorder point keeps: checked against its rules once entered, and its required message while empty — left
// out (an Add Items row before it is typed) or null (a cleared form input) alike
function requiredLevel(rules: NumericFieldOptions, required: string) {
  return zodNumericField({ ...rules, nullable: true })
    .optional()
    .transform((qty, ctx) => {
      if (qty !== null && qty !== undefined) return qty;
      ctx.addIssue({ code: 'custom', message: required });
      return z.NEVER;
    });
}

// How a site replenishes an item, as its inputs hold it (an empty level null, so the input stays controlled) and read as
// what is sent: manual keeps no levels, so any typed before switching are dropped unchecked; a reorder point needs all
// three, bounded by one another. Each Add Items row is checked with it too
export function buildReplenishmentSchema(bounds: ReplenishmentBounds) {
  const rules = levelRules(bounds);
  return z.discriminatedUnion('replenishment', [
    z
      .object({
        replenishment: z.literal(ReplenishmentMethodValues.MANUAL),
        safetyStock: zodNumericField({ nullable: true }).optional(),
        reorderPoint: zodNumericField({ nullable: true }).optional(),
        maxStock: zodNumericField({ nullable: true }).optional(),
      })
      .transform(({ replenishment }) => ({ replenishment })),
    z.object({
      replenishment: z.literal(ReplenishmentMethodValues.REORDER_POINT),
      safetyStock: requiredLevel(rules.safetyStock, 'Safety stock is required'),
      reorderPoint: requiredLevel(rules.reorderPoint, 'Reorder point is required'),
      maxStock: requiredLevel(rules.maxStock, 'Maximum stock is required'),
    }),
  ]);
}

// Adds an item picked from those the current site does not carry; a price control left out is the legal entity's
export function buildAddToSiteSchema(bounds: ReplenishmentBounds, defaultPriceControl?: PriceControl) {
  return z
    .object({
      inventoryItemId: z.uuid('Inventory item is required'),
      purchasingGroupId: z.uuid().nullish(),
      ...startingValuationFields,
    })
    .superRefine((valuation, ctx) => refineStartingValuation(valuation, ctx, defaultPriceControl))
    .and(buildReplenishmentSchema(bounds));
}

// Adds the item to a site picked from those of the legal entity that do not carry it; a price control left out is the
// legal entity's
export function buildAddToLeSiteSchema(bounds: ReplenishmentBounds, defaultPriceControl?: PriceControl) {
  return z
    .object({ siteId: z.uuid('Site is required'), purchasingGroupId: z.uuid().nullish(), ...startingValuationFields })
    .superRefine((valuation, ctx) => refineStartingValuation(valuation, ctx, defaultPriceControl))
    .and(buildReplenishmentSchema(bounds));
}

function refineStartingValuation(
  valuation: StartingValuation,
  ctx: z.RefinementCtx,
  defaultPriceControl?: PriceControl,
) {
  const issue = startingValuationIssue(valuation, defaultPriceControl);
  if (issue) ctx.addIssue({ code: 'custom', path: [issue.path], message: issue.message });
}

// Why the site stops buying the item
export const blockSiteItemSchema = z.object({
  reason: z.string({ error: 'Reason is required' }).trim().min(1, 'Reason is required').max(500),
});

// Adds several items at once; the items named take their starting price in the form, each one required
export function buildBulkAddToSiteSchema(pricedItemIds: string[]) {
  return z.object({
    purchasingGroupId: z.uuid().nullish(),
    prices: z.object(
      Object.fromEntries(
        pricedItemIds.map((id) => [id, zodCurrencyField({ required: 'A standard price is needed', positive: true })]),
      ),
    ),
  });
}

export type ReplenishmentFormValues = z.input<ReturnType<typeof buildReplenishmentSchema>>;
export type ReplenishmentFormData = z.output<ReturnType<typeof buildReplenishmentSchema>>;
export type AddToSiteFormValues = z.input<ReturnType<typeof buildAddToSiteSchema>>;
export type AddToSiteFormData = z.output<ReturnType<typeof buildAddToSiteSchema>>;
export type AddToLeSiteFormValues = z.input<ReturnType<typeof buildAddToLeSiteSchema>>;
export type AddToLeSiteFormData = z.output<ReturnType<typeof buildAddToLeSiteSchema>>;
export type BlockSiteItemFormData = z.infer<typeof blockSiteItemSchema>;
export type BulkAddToSiteFormValues = z.input<ReturnType<typeof buildBulkAddToSiteSchema>>;
export type BulkAddToSiteFormData = z.output<ReturnType<typeof buildBulkAddToSiteSchema>>;

export type ReplenishmentPayload =
  | { replenishment: typeof ReplenishmentMethodValues.MANUAL }
  | {
      replenishment: typeof ReplenishmentMethodValues.REORDER_POINT;
      safetyStock: number;
      reorderPoint: number;
      maxStock: number;
    };

export type AddToSitePayload = ReplenishmentPayload & StartingValuationPayload & { purchasingGroupId?: string };

export type BulkAddToSiteItem = { inventoryItemId: string; valuationPrice?: CurrencyValue } & ReplenishmentPayload;

// An item whose starting price a bulk add asks for
export interface BulkAddPricedItem {
  inventoryItemId: string;
  name: string;
  uomSymbol: string;
}

export interface BulkAddToSitePayload {
  purchasingGroupId?: string;
  items: BulkAddToSiteItem[];
}

export interface CandidateReplenishment {
  replenishment: ReplenishmentMethod;
  safetyStock?: number;
  reorderPoint?: number;
  maxStock?: number;
  // What one stock unit is worth to begin with, once typed
  valuationPrice?: CurrencyValue;
}

export const CANDIDATE_LEVELS = ['safetyStock', 'reorderPoint', 'maxStock'] as const;

export type CandidateLevel = (typeof CANDIDATE_LEVELS)[number];

// The replenishment alone out of a form's data, as the API takes it
export function replenishmentPayload(data: ReplenishmentPayload): ReplenishmentPayload {
  if (data.replenishment === ReplenishmentMethodValues.MANUAL) return { replenishment: data.replenishment };
  return {
    replenishment: data.replenishment,
    safetyStock: data.safetyStock,
    reorderPoint: data.reorderPoint,
    maxStock: data.maxStock,
  };
}
