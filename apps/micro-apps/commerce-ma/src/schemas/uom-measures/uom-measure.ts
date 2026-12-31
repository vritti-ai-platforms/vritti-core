import { z } from '@vritti/quantum-ui-native/zod';
import { ownUnitFields } from '../uom/uom';

export const uomMeasureSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or fewer'),
});

// A new measure with its main unit, the one its other units are sized in
export const createUomMeasureSchema = uomMeasureSchema.extend({
  unitName: ownUnitFields.name,
  symbol: ownUnitFields.symbol,
  unCode: ownUnitFields.unCode,
  decimals: ownUnitFields.decimals,
});

export type UomMeasureFormValues = z.infer<typeof uomMeasureSchema>;

export type CreateUomMeasureFormValues = z.infer<typeof createUomMeasureSchema>;
