import { z, zodNumericField } from '@vritti/quantum-ui-native/zod';

// The largest number either side of a unit's size takes
const MAX_UOM_QTY = 2_147_483_647;

// The most decimals a quantity in a unit can have
export const MAX_UOM_DECIMALS = 3;

const sizeQuantity = zodNumericField({ positive: true, integer: true, max: MAX_UOM_QTY });

const decimalsField = zodNumericField({ integer: true, min: 0, max: MAX_UOM_DECIMALS });

export const ownUnitFields = {
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(50),
  symbol: z.string({ error: 'Symbol is required' }).trim().min(1, 'Symbol is required').max(10),
  unCode: z
    .string()
    .trim()
    .regex(/^([A-Z0-9]{2,3})?$/, 'Two or three capital letters or numbers')
    .optional(),
  decimals: decimalsField,
};

// Builds the form of an own unit: sized always, or for a new packing unit only once it is a number of another one
export function buildOwnUomSchema({ isSized }: { isSized: boolean }) {
  return z
    .object({
      ...ownUnitFields,
      baseUnitId: z.uuid().optional(),
      uomQty: sizeQuantity.optional(),
      baseUomQty: sizeQuantity.optional(),
    })
    .superRefine((data, ctx) => {
      if (!isSized && data.baseUnitId === undefined) return;
      if (!data.uomQty) ctx.addIssue({ code: 'custom', path: ['uomQty'], message: 'Quantity is required' });
      if (!data.baseUomQty) ctx.addIssue({ code: 'custom', path: ['baseUomQty'], message: 'Quantity is required' });
    });
}

export type OwnUomFormValues = z.infer<ReturnType<typeof buildOwnUomSchema>>;

// A unit of the standard list keeps its name, symbol and size; only its decimals change
export const standardUomSchema = z.object({ decimals: decimalsField });

export type StandardUomFormValues = z.infer<typeof standardUomSchema>;
