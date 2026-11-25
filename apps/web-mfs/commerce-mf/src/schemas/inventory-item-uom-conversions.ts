import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';
import { type MeasureFigures, measureFiguresSchema } from './measures';

export interface InventoryItemUomConversionData extends MeasureFigures {
  id: string;
  inventoryItemId: string;
  uomId: string;
  uomName: string;
  uomSymbol: string;
  primaryUomQty: number;
  uomQty: number;
  toPrimaryConversionFactor: number;
  toUomConversionFactor: number;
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
}

export interface InventoryItemUnitsData {
  primaryUomId: string;
  primaryUomAllowDecimal: boolean;
  displayUomId: string;
  cascadeUnits: boolean;
  units: InventoryItemUnitData[];
}

export type InventoryItemUomConversionsTableResponse = TableResponse<InventoryItemUomConversionData>;

const positiveInt = zodNumericField({ required: 'Value is required', positive: true, integer: true });

const conversionShape = measureFiguresSchema.extend({
  primaryUomQty: positiveInt,
  uomQty: positiveInt,
});

// Rejects a unit that does not come to the item's primary unit exactly at the 3 places quantities keep, or to a whole
// number of it where the primary unit takes no decimals (3 pack = 1 tab would hold a third of a tablet each)
function enforceExactSize(
  data: { primaryUomQty?: number; uomQty?: number },
  ctx: z.RefinementCtx,
  primaryAllowsDecimal: boolean,
) {
  if (!data.primaryUomQty || !data.uomQty) return;
  const size = new Decimal(data.primaryUomQty).div(data.uomQty);
  if (primaryAllowsDecimal ? size.toDecimalPlaces(3).eq(size) : size.isInteger()) return;
  ctx.addIssue({
    code: 'custom',
    path: ['uomQty'],
    message: primaryAllowsDecimal
      ? 'One unit must come to the primary unit exactly, to 3 decimals'
      : 'One unit must come to a whole number of the primary unit',
  });
}

// The edit-conversion form, its ratio exact in the item's primary unit
export function buildUpdateInventoryItemUomConversionSchema(primaryAllowsDecimal: boolean) {
  return conversionShape.superRefine((data, ctx) => enforceExactSize(data, ctx, primaryAllowsDecimal));
}

// The add-conversion form, checked as the edit form is
export function buildCreateInventoryItemUomConversionSchema(primaryAllowsDecimal: boolean) {
  return conversionShape
    .extend({ uomId: z.uuid('UOM is required') })
    .superRefine((data, ctx) => enforceExactSize(data, ctx, primaryAllowsDecimal));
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
