import { z } from '@vritti/quantum-ui/zod';

// The measures of the standard list that pickers narrow units to
export const StandardMeasureValues = { WEIGHT: 'WEIGHT', VOLUME: 'VOLUME', LENGTH: 'LENGTH' } as const;
export type StandardMeasure = (typeof StandardMeasureValues)[keyof typeof StandardMeasureValues];

// What units measure: one of the standard list, or the organization's own
export interface UomMeasureData {
  // What requests name it by: a standard measure's code, or an own measure's id
  key: string;
  // Null for a standard measure none of whose units are turned on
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
