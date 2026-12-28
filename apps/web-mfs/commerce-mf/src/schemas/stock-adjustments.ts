import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyField } from '@vritti/quantum-ui/zod';
import { type BatchUnit, batchSizeField, type MeasuredBatchSize, numericFieldWhen } from './batch-size';
import type { InventoryTracking } from './inventory-items';

export const StockAdjustmentTypeValues = {
  WASTE: 'WASTE',
  DAMAGE: 'DAMAGE',
  THEFT: 'THEFT',
  EXPIRED: 'EXPIRED',
  CORRECTION: 'CORRECTION',
  OPENING_STOCK: 'OPENING_STOCK',
} as const;
export type StockAdjustmentType = (typeof StockAdjustmentTypeValues)[keyof typeof StockAdjustmentTypeValues];

export const stockAdjustmentTypeConfig: Record<
  StockAdjustmentType,
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  OPENING_STOCK: { label: 'Opening Stock', variant: 'default' },
  WASTE: { label: 'Waste', variant: 'destructive' },
  DAMAGE: { label: 'Damage', variant: 'destructive' },
  THEFT: { label: 'Theft', variant: 'destructive' },
  EXPIRED: { label: 'Expired', variant: 'destructive' },
  CORRECTION: { label: 'Correction', variant: 'outline' },
};

export const StockAdjustmentStatusValues = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
} as const;
export type StockAdjustmentStatus = (typeof StockAdjustmentStatusValues)[keyof typeof StockAdjustmentStatusValues];

export const stockAdjustmentStatusConfig: Record<
  StockAdjustmentStatus,
  { label: string; variant: 'outline' | 'default' }
> = {
  DRAFT: { label: 'Draft', variant: 'outline' },
  PUBLISHED: { label: 'Published', variant: 'default' },
};

export { type InventoryTracking, InventoryTrackingValues } from './inventory-items';

// What adding a lot to an adjustment returns
export interface CreatedStockAdjustmentLot {
  id: string;
  lotNumber: string;
}

export interface StockAdjustmentLotData {
  id: string;
  stockAdjustmentId: string;
  lotNumber: string;
  manufacturingDate: string | null;
  expiryDate: string | null;
  resolvedLotId: string | null;
  // What the batch was measured at, for an item with a unit whose size varies by batch
  size: MeasuredBatchSize | null;
  linesCount: number;
  totalQuantity: number;
  createdAt: string;
  display: Record<'totalQuantity', DisplayQuantity | null>;
}

export type StockAdjustmentLotDetailData = StockAdjustmentLotData;

export interface StockAdjustmentLineData {
  id: string;
  stockAdjustmentId: string;

  stockAdjustmentLotId: string | null;
  locationId: string | null;
  locationName: string | null;
  locationPath: string | null;
  lotNumber: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;

  quantId: string | null;
  quantLotNumber: string | null;
  quantLocationId: string | null;
  quantLocationName: string | null;
  quantLocationPath: string | null;
  quantTotalQuantity: number | null;
  quantReservedQuantity: number | null;
  quantAvailableQuantity: number | null;
  // The pieces the source stock holds, when counted in them
  quantPackQty: number | null;

  uomId: string;
  uomName: string;
  uomSymbol: string;

  uomQty: number;
  primaryUomQty: number;
  // Its pieces, for an item counted in pieces of its own weight; 0 changes the weight alone
  packQty: number | null;
  resolvedQuantId: string | null;
  isBalanced: boolean;
  lineItemsCount: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  display: Record<
    'primaryUomQty' | 'quantTotalQuantity' | 'quantReservedQuantity' | 'quantAvailableQuantity',
    DisplayQuantity | null
  >;
}

export interface StockAdjustmentLineItemData {
  id: string;
  stockAdjustmentLineId: string;
  serialNumber: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface StockAdjustmentData {
  id: string;
  code: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemUomId: string;
  inventoryItemUomSymbol: string;
  inventoryItemTracking: InventoryTracking;
  type: StockAdjustmentType;
  totalQuantity: number;
  status: StockAdjustmentStatus;
  reason: string | null;
  unitCost: CurrencyValue | null;
  isPublishable: boolean;
  metadata: Record<string, unknown>;
  publishedAt: string | null;
  createdAt: string;
  display: Record<'totalQuantity', DisplayQuantity | null>;
}

export interface StockAdjustmentTreeNode {
  id: string;
  name: string;
  path: string[];
  kind: 'lot' | 'line';
  totalQuantity?: number;
  linesCount?: number;
  uomQty?: number;
  lineItemsCount?: number;
  isBalanced: boolean;
  children?: StockAdjustmentTreeNode[];
  display?: Record<'totalQuantity', DisplayQuantity | null>;
}

// How many rows an adjustment's Breakdown tab lists: its lines, and the draft lots opening stock groups them under
export interface StockAdjustmentCounts {
  lineCount: number;
  lotCount: number;
}

export type StockAdjustmentsTableResponse = TableResponse<StockAdjustmentData>;
export type StockAdjustmentLinesTableResponse = TableResponse<StockAdjustmentLineData>;
export type StockAdjustmentLineItemsTableResponse = TableResponse<StockAdjustmentLineItemData>;

// Form schemas

export const createStockAdjustmentSchema = z
  .object({
    inventoryItemId: z.uuid('Inventory item is required'),
    type: z.enum(['OPENING_STOCK', 'WASTE', 'DAMAGE', 'THEFT', 'EXPIRED', 'CORRECTION'], {
      message: 'Adjustment type is required',
    }),
    reason: z.string().min(1, 'Reason is required'),
    // Opening-stock valuation (site currency, per primary UOM). Required when type is OPENING_STOCK.
    unitCost: zodCurrencyField({ positive: true }).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'OPENING_STOCK' && (!data.unitCost?.value || Number(data.unitCost.value) <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['unitCost'],
        message: 'Unit cost is required for opening stock',
      });
    }
  });
export type CreateStockAdjustmentFormData = z.infer<typeof createStockAdjustmentSchema>;

export const updateStockAdjustmentSchema = z.object({
  reason: z.string().min(1, 'Reason is required'),
  unitCost: zodCurrencyField({ positive: true }).optional(),
});
export type UpdateStockAdjustmentFormData = z.infer<typeof updateStockAdjustmentSchema>;

// A batch of an item with a unit whose size varies by batch is measured as well
export function buildStockAdjustmentLotSchema(unit: BatchUnit | null | undefined) {
  return z
    .object({
      lotNumber: z.string().min(1, 'Lot number is required').max(100),
      manufacturingDate: z.string().nullable().optional(),
      expiryDate: z.string({ error: 'Expiry date is required' }).min(1, 'Expiry date is required'),
      size: batchSizeField(unit),
    })
    .refine((data) => !data.manufacturingDate || new Date(data.expiryDate) > new Date(data.manufacturingDate), {
      message: 'Expiry date must be after manufacturing date',
      path: ['expiryDate'],
    });
}
export type AddStockAdjustmentLotFormData = z.infer<ReturnType<typeof buildStockAdjustmentLotSchema>>;

// The quantity keeps to the decimals of the unit picked, unknown until its option is loaded; an item counted in pieces
// and entered in another unit is asked for its pieces instead
export function buildOpeningStockLineSchema(opts: { decimals: number | undefined; byPieces: boolean }) {
  return z.object({
    stockAdjustmentLotId: z.uuid().optional(), // null for tracking='QUANTITY'
    locationId: z.uuid('Location is required'),
    uomId: z.uuid('UOM is required'),
    uomQty: numericFieldWhen(!opts.byPieces, {
      required: 'Quantity is required',
      positive: true,
      decimals: opts.decimals,
    }),
    pieces: numericFieldWhen(opts.byPieces, { required: 'Pieces are required', positive: true, integer: true }),
  });
}
export type OpeningStockLineFormData = z.infer<ReturnType<typeof buildOpeningStockLineSchema>>;

export interface ChangeQuantityRules {
  // A correction may add or take; every other type only takes
  isCorrection: boolean;
  // The picked unit's decimals, unknown until its option is loaded
  decimals: number | undefined;
  // What the source stock holds, in the picked unit and in pieces
  maxQty?: number;
  maxPieces?: number;
  // Stock counted in pieces and entered in another unit: its pieces are asked for, and its quantity only when none moves
  byPieces: boolean;
}

// The quantity a change line moves, signed for a correction
function changedQuantityField(asked: boolean, { isCorrection, decimals, maxQty }: ChangeQuantityRules) {
  return numericFieldWhen(asked, {
    required: 'Quantity is required',
    decimals,
    ...(isCorrection ? { nonZero: true } : { positive: true, max: maxQty }),
  });
}

function changeQuantityShape(rules: ChangeQuantityRules) {
  return {
    pieces: numericFieldWhen(rules.byPieces, {
      required: 'Pieces are required',
      integer: true,
      ...(rules.isCorrection ? {} : { min: 0, max: rules.maxPieces }),
    }),
    uomQty: changedQuantityField(!rules.byPieces, rules),
    uomId: z.uuid('UOM is required'),
  };
}

// Requires the quantity of a line that moves no piece, as it changes the weight alone
function enforceWeightChange(rules: ChangeQuantityRules) {
  return (data: { pieces?: number; uomQty?: number }, ctx: z.RefinementCtx) => {
    if (!rules.byPieces || data.pieces !== 0) return;
    const checked = changedQuantityField(true, rules).safeParse(data.uomQty);
    for (const issue of checked.error?.issues ?? []) {
      ctx.addIssue({ code: 'custom', path: ['uomQty'], message: issue.message });
    }
  };
}

export function buildAddChangeLineSchema(rules: ChangeQuantityRules) {
  return z
    .object({ quantId: z.uuid('Quant is required'), ...changeQuantityShape(rules) })
    .superRefine(enforceWeightChange(rules));
}
export type AddChangeLineFormData = z.infer<ReturnType<typeof buildAddChangeLineSchema>>;

export function buildUpdateChangeLineSchema(rules: ChangeQuantityRules) {
  return z.object(changeQuantityShape(rules)).superRefine(enforceWeightChange(rules));
}
export type UpdateChangeLineFormData = z.infer<ReturnType<typeof buildUpdateChangeLineSchema>>;

// What a change line sends: its quantity, its pieces, or no piece and the weight that changes alone
export function changeQuantityPayload(
  data: { uomQty?: number; pieces?: number },
  byPieces: boolean,
): { uomQty?: number; pieces?: number } {
  if (!byPieces) return { uomQty: data.uomQty };
  return data.pieces === 0 ? { pieces: 0, uomQty: data.uomQty } : { pieces: data.pieces };
}

export const addStockAdjustmentLineItemSchema = z.object({
  serialNumber: z.string({ error: 'Serial number is required' }).min(1, 'Serial number is required').max(100),
});
export type AddStockAdjustmentLineItemFormData = z.infer<typeof addStockAdjustmentLineItemSchema>;
