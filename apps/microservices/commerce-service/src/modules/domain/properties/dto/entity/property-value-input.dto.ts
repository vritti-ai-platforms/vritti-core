import type Decimal from '@vritti/api-sdk/decimal';
import type { PropertyTypeValues } from '@/db/schema';

// A unit a number was entered in, with how many of its group's base unit one of it is
export interface PropertyValueUnit {
  id: string;
  measureId: string | null;
  baseUnits: Decimal;
  baseOffset: number | null;
}

// One value entered for a property, before it is checked against the property
export type PropertyValueInput =
  | { type: typeof PropertyTypeValues.VALUE_LIST; valueId: string }
  | { type: typeof PropertyTypeValues.TEXT; text: string }
  | { type: typeof PropertyTypeValues.NUMBER; number: string; unit: PropertyValueUnit | null }
  | { type: typeof PropertyTypeValues.BOOLEAN; boolean: boolean }
  | { type: typeof PropertyTypeValues.DATE; date: string };

export type NumberPropertyValueInput = Extract<PropertyValueInput, { type: typeof PropertyTypeValues.NUMBER }>;
