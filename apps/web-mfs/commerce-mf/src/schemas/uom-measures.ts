import { z } from '@vritti/quantum-ui/zod';
import { type CreateOwnUomFields, ownUnitFields } from './uom';

// The measures of the standard list that pickers narrow units to
export const StandardMeasureValues = { WEIGHT: 'WEIGHT', VOLUME: 'VOLUME', LENGTH: 'LENGTH' } as const;
export type StandardMeasure = (typeof StandardMeasureValues)[keyof typeof StandardMeasureValues];

// What units measure: one of the standard list, or the organization's own
export interface UomMeasureData {
  // What requests name it by: a standard measure's code, or an own measure's id
  key: string;
  // Null for a standard measure none of whose units are added
  id: string | null;
  standardCode: string | null;
  name: string;
  // The unit every other one is sized in; null for an own measure with no units yet
  mainUnitSymbol: string | null;
  unitsOn: number;
  canDelete: boolean;
}

export const uomMeasureSchema = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(100),
});

export type UomMeasureFormData = z.infer<typeof uomMeasureSchema>;

// A new measure and its main unit; `name` is the measure's, as in what the server refuses
export const createUomMeasureSchema = uomMeasureSchema.extend({
  unitName: ownUnitFields.name,
  symbol: ownUnitFields.symbol,
  unCode: ownUnitFields.unCode,
  decimals: ownUnitFields.decimals,
});

export type CreateUomMeasureFormData = z.infer<typeof createUomMeasureSchema>;

export interface CreateUomMeasureData {
  name: string;
  // The unit every other one of the measure is sized in
  mainUnit: CreateOwnUomFields;
}
