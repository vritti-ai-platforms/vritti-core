import Decimal from '@vritti/quantum-ui/decimal';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';
import { type UnitByBatch, type UomSizeKind, UomSizeKindValues } from './batch-size';
import { type MeasureFigures, type PackFigureEntries, packFiguresSchema } from './measures';

export interface InventoryItemUomConversionData extends MeasureFigures {
  id: string;
  inventoryItemId: string;
  uomId: string;
  uomName: string;
  uomSymbol: string;
  primaryUomQty: number;
  uomQty: number;
  // Whether the size is the same for every batch or measured on each, and how far a batch may be from it
  sizeKind: UomSizeKind;
  tolerancePercent: number | null;
  toPrimaryConversionFactor: number;
  toUomConversionFactor: number;
  figures: PackFigureEntries;
  isDisplayUnit: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItemUnitData {
  uomId: string;
  name: string;
  symbol: string;
  primaryUomQty: number;
  uomQty: number;
  // Whether the unit is one of the item's own pack conversions rather than a unit of its family
  isPack: boolean;
  // How many decimals a quantity in the unit may have
  decimals: number;
}

export interface InventoryItemUnitsData {
  primaryUomId: string;
  primaryUomDecimals: number;
  displayUomId: string;
  cascadeUnits: boolean;
  units: InventoryItemUnitData[];
  // The item's one unit whose size is measured on every batch
  unitByBatch: UnitByBatch | null;
}

export type InventoryItemUomConversionsTableResponse = TableResponse<InventoryItemUomConversionData>;

const positiveInt = zodNumericField({ required: 'Value is required', positive: true, integer: true });

const conversionShape = packFiguresSchema.extend({
  primaryUomQty: positiveInt,
  uomQty: positiveInt,
  sizeKind: z.enum([UomSizeKindValues.FIXED, UomSizeKindValues.PIECES_BY_BATCH, UomSizeKindValues.CONTENT_BY_BATCH]),
  tolerancePercent: zodNumericField({ nullable: true, min: 0, max: 100, decimals: 2 }),
});

// Rejects a fixed size that does not come to the item's primary unit exactly at the decimals that unit takes (3 pack = 1 tab
// would hold a third of a tablet each)
function enforceExactSize(
  data: { primaryUomQty?: number; uomQty?: number; sizeKind: UomSizeKind },
  ctx: z.RefinementCtx,
  primaryDecimals: number,
) {
  if (data.sizeKind !== UomSizeKindValues.FIXED || !data.primaryUomQty || !data.uomQty) return;
  const size = new Decimal(data.primaryUomQty).div(data.uomQty);
  if (size.toDecimalPlaces(primaryDecimals).eq(size)) return;
  ctx.addIssue({
    code: 'custom',
    path: ['uomQty'],
    message:
      primaryDecimals === 0
        ? 'One unit must come to a whole number of the primary unit'
        : `One unit must come to the primary unit exactly, with ${pluralize('decimal', primaryDecimals, true)} at most`,
  });
}

// The edit-conversion form, its ratio exact in the item's primary unit
export function buildUpdateInventoryItemUomConversionSchema(primaryDecimals: number) {
  return conversionShape.superRefine((data, ctx) => enforceExactSize(data, ctx, primaryDecimals));
}

// The add-conversion form, checked as the edit form is
export function buildCreateInventoryItemUomConversionSchema(primaryDecimals: number) {
  return conversionShape
    .extend({ uomId: z.uuid('UOM is required') })
    .superRefine((data, ctx) => enforceExactSize(data, ctx, primaryDecimals));
}

export type CreateInventoryItemUomConversionFormData = z.infer<
  ReturnType<typeof buildCreateInventoryItemUomConversionSchema>
>;
export type UpdateInventoryItemUomConversionFormData = z.infer<
  ReturnType<typeof buildUpdateInventoryItemUomConversionSchema>
>;

export type UpdateInventoryItemUomConversionPayload = UpdateInventoryItemUomConversionFormData & {
  conversionId: string;
};

// A size that is the same for every batch has no difference to allow
export function conversionPayload<T extends { sizeKind: UomSizeKind; tolerancePercent: number | null }>(data: T): T {
  return data.sizeKind === UomSizeKindValues.FIXED ? { ...data, tolerancePercent: null } : data;
}
