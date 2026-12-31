import type { CreateResponse, TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';

export const UomKindValues = {
  BASE: 'base',
  DERIVED: 'derived',
  // A packing unit that is not itself a number of another one
  PACKING: 'packing',
} as const;

export type UomKind = (typeof UomKindValues)[keyof typeof UomKindValues];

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
  uomQty: sizeQuantity.optional(),
  baseUomQty: sizeQuantity.optional(),
  decimals: decimalsField,
};

// Asks for both sides of a unit's size where it is sized in another unit
function requireSize(data: { uomQty?: number | null; baseUomQty?: number | null }, ctx: z.RefinementCtx) {
  if (!data.uomQty) ctx.addIssue({ code: 'custom', path: ['uomQty'], message: 'Quantity is required' });
  if (!data.baseUomQty) ctx.addIssue({ code: 'custom', path: ['baseUomQty'], message: 'Quantity is required' });
}

// Builds the form of a new unit: sized always, or for a packing unit only once it is a number of another one
export function buildCreateUomSchema({ isSized }: { isSized: boolean }) {
  return z.object({ ...ownUnitFields, baseUnitId: z.uuid().optional() }).superRefine((data, ctx) => {
    if (isSized || data.baseUnitId !== undefined) requireSize(data, ctx);
  });
}

export type CreateUomFormData = z.infer<ReturnType<typeof buildCreateUomSchema>>;

// Builds the edit form of an own unit, whose size is asked for while it has one
export function buildUpdateOwnUomSchema({ isSized }: { isSized: boolean }) {
  return z.object(ownUnitFields).superRefine((data, ctx) => {
    if (isSized) requireSize(data, ctx);
  });
}

export type UpdateOwnUomFormData = z.infer<ReturnType<typeof buildUpdateOwnUomSchema>>;

// A unit of the standard list keeps its name, symbol and size; only its decimals change
export const updateStandardUomSchema = z.object({ decimals: decimalsField });

export type UpdateStandardUomFormData = z.infer<typeof updateStandardUomSchema>;

export type CreateUomResponse = CreateResponse<UomData>;

// What a unit is added as: one of the standard list, or the organization's own in a measure or among the packing units
export const NewUomKindValues = { STANDARD: 'STANDARD', MEASURE: 'MEASURE', PACKING: 'PACKING' } as const;

export interface CreateOwnUomFields {
  name: string;
  symbol: string;
  unCode?: string;
  decimals: number;
}

export type CreateUomData =
  | { kind: typeof NewUomKindValues.STANDARD; unCode: string }
  // Without a size, the first unit of an own measure: the one the others are sized in
  | (CreateOwnUomFields & {
      kind: typeof NewUomKindValues.MEASURE;
      measure: string;
      baseUomQty?: number;
      uomQty?: number;
    })
  | (CreateOwnUomFields & {
      kind: typeof NewUomKindValues.PACKING;
      size?: { baseUnitId: string; baseUomQty?: number; uomQty?: number };
    });

export interface UpdateUomData {
  name?: string;
  symbol?: string;
  unCode?: string | null;
  baseUomQty?: number;
  uomQty?: number;
  decimals?: number;
}

export type UomSelectSource = 'id' | 'name' | 'symbol' | 'measureId';

export type UomSelectSort = 'name' | 'symbol';

export type ItemUnitSelectSort = 'size' | 'name';

export interface UomSelectFields {
  symbol: string;
  decimals: number;
}

export interface ItemUnitSelectFields extends UomSelectFields {
  primaryUomQty: number;
  uomQty: number;
}

export const UomPickerModeValues = {
  UNITS: 'units',
  ITEM_UNITS: 'itemUnits',
  SUPPLIER_UNITS: 'supplierUnits',
  NEW_SUPPLIER_UNITS: 'newSupplierUnits',
  QUOTATION: 'quotation',
} as const;

// The organization's own unit that repeats a standard one it has not added
export interface OwnUomTwin {
  id: string;
  name: string;
  symbol: string;
  // Whether adding the standard one takes it over; it is refused otherwise
  sameSize: boolean;
}

export interface UomData {
  // Null for a unit of the standard list that is not added
  id: string | null;
  unCode: string | null;
  measureId: string | null;
  name: string;
  symbol: string;
  isStandard: boolean;
  isOn: boolean;
  // Whether it is sized in no other unit
  isMain: boolean;
  baseUnitId: string | null;
  baseSymbol: string | null;
  // uomQty of it are worth baseUomQty of the unit it is sized in
  baseUomQty: number;
  uomQty: number;
  // What is added to a reading before its size applies (°F, K); null for any other unit
  baseOffset: number | null;
  decimals: number;
  isUsed: boolean;
  ownTwin: OwnUomTwin | null;
}

export type UomTableResponse = TableResponse<UomData>;
