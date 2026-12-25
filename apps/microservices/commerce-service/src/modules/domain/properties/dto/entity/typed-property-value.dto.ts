import type { PropertyTypeValues } from '@/db/schema';

export interface NumberPropertyValueInput {
  type: typeof PropertyTypeValues.NUMBER;
  number: string;
  unit: { id: string; symbol: string; baseNumber: string } | null;
}

export interface DatePropertyValueInput {
  type: typeof PropertyTypeValues.DATE;
  date: string;
}

export interface BooleanPropertyValueInput {
  type: typeof PropertyTypeValues.BOOLEAN;
  value: boolean;
}

export type TypedPropertyValueInput = NumberPropertyValueInput | DatePropertyValueInput | BooleanPropertyValueInput;
