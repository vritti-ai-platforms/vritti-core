import { z, zodCodeField, zodNumericField, zodResolver } from '@vritti/quantum-ui/zod';
import type { Resolver } from 'react-hook-form';

// What a physical dimension's units measure, where they are the organization's weights or volumes. Weights are kept
// in grams and volumes in millilitres, so such a dimension says how many of those its base unit comes to
export const UomMeasureValues = { WEIGHT: 'WEIGHT', VOLUME: 'VOLUME' } as const;
export type UomMeasure = (typeof UomMeasureValues)[keyof typeof UomMeasureValues];

export const UOM_MEASURE_LABEL: Record<UomMeasure, string> = { WEIGHT: 'Weight', VOLUME: 'Volume' };
export const UOM_MEASURE_BASE_LABEL: Record<UomMeasure, string> = { WEIGHT: 'Grams', VOLUME: 'Millilitres' };
export const uomMeasureOptions = [
  { value: UomMeasureValues.WEIGHT, label: UOM_MEASURE_LABEL.WEIGHT },
  { value: UomMeasureValues.VOLUME, label: UOM_MEASURE_LABEL.VOLUME },
];

export interface UomDimensionCountData {
  count: number;
}

export interface UomDimensionData {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isPhysical: boolean;
  measure: UomMeasure | null;
  measureBaseSize: number | null;
  canEdit?: boolean;
  canDelete?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UomDimensionBaseUnit {
  id: string;
  name: string;
  symbol: string;
}

export interface UomDimensionDetailData extends UomDimensionData {
  baseUnits: UomDimensionBaseUnit[];
}

const dimensionFields = {
  code: zodCodeField({ max: 50 }),
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().optional(),
  isPhysical: z.boolean(),
  measure: z.enum(UomMeasureValues).nullish(),
  measureBaseSize: zodNumericField({ nullable: true, positive: true }),
};

// A dimension that holds the weights or the volumes says how many grams or millilitres its base unit comes to
function refineMeasure(
  data: { measure?: UomMeasure | null; measureBaseSize: number | null },
  context: z.RefinementCtx,
): void {
  if (data.measure && data.measureBaseSize === null) {
    context.addIssue({ code: 'custom', path: ['measureBaseSize'], message: 'Size is required' });
  }
}

// What a dimension form sends for its measure: both figures together, or neither
export function measurePayload(data: {
  isPhysical: boolean;
  measure?: UomMeasure | null;
  measureBaseSize: number | null;
}) {
  return data.isPhysical && data.measure
    ? { measure: data.measure, measureBaseSize: data.measureBaseSize }
    : { measure: null, measureBaseSize: null };
}

const _createUomDimensionSchema = z.object(dimensionFields).superRefine(refineMeasure);

export const createUomDimensionSchema = _createUomDimensionSchema;

export type CreateUomDimensionData = z.infer<typeof _createUomDimensionSchema>;
export type CreateUomDimensionFormData = CreateUomDimensionData;

export const createUomDimensionResolver = zodResolver(
  _createUomDimensionSchema,
) as unknown as Resolver<CreateUomDimensionFormData>;

const unitCount = zodNumericField({ positive: true, integer: true }).optional();

// Builds the dimension edit schema, needing a base and sizes when several base units join on marking it physical
export function buildUpdateUomDimensionSchema(options: { baseUnitIds: string[]; wasPhysical: boolean }) {
  return z
    .object({
      ...dimensionFields,
      baseUnitId: z.uuid().optional(),
      conversions: z.record(z.string(), z.object({ uomQty: unitCount, baseUomQty: unitCount })).optional(),
    })
    .superRefine((data, ctx) => {
      refineMeasure(data, ctx);
      if (!data.isPhysical || options.wasPhysical || options.baseUnitIds.length <= 1) return;
      if (!data.baseUnitId) {
        ctx.addIssue({ code: 'custom', path: ['baseUnitId'], message: 'Pick the base unit' });
        return;
      }
      for (const uomId of options.baseUnitIds) {
        if (uomId === data.baseUnitId) continue;
        const size = data.conversions?.[uomId];
        if (!size?.uomQty) {
          ctx.addIssue({ code: 'custom', path: ['conversions', uomId, 'uomQty'], message: 'Required' });
        }
        if (!size?.baseUomQty) {
          ctx.addIssue({ code: 'custom', path: ['conversions', uomId, 'baseUomQty'], message: 'Required' });
        }
      }
    });
}

export type UpdateUomDimensionFormData = z.infer<ReturnType<typeof buildUpdateUomDimensionSchema>>;

export interface UomToBaseConversion {
  uomId: string;
  uomQty: number;
  baseUomQty: number;
}

export interface UpdateUomDimensionData {
  code?: string;
  name?: string;
  description?: string;
  isPhysical?: boolean;
  measure?: UomMeasure | null;
  measureBaseSize?: number | null;
  baseUnitId?: string;
  conversions?: UomToBaseConversion[];
}
