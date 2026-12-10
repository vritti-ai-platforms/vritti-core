import { z, zodCodeField, zodNumericField, zodResolver } from '@vritti/quantum-ui/zod';
import type { Resolver } from 'react-hook-form';

export interface UomDimensionCountData {
  count: number;
}

export interface UomDimensionData {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isPhysical: boolean;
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
};

const _createUomDimensionSchema = z.object(dimensionFields);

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
  baseUnitId?: string;
  conversions?: UomToBaseConversion[];
}
