import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const UOM_ACTIVITY_ACTIONS = ['uom.added', 'uom.changed', 'uom.removed'] as const;
export type UomActivityAction = (typeof UOM_ACTIVITY_ACTIONS)[number];
export const UomActivityActionValues = {
  ADDED: 'uom.added',
  CHANGED: 'uom.changed',
  REMOVED: 'uom.removed',
} as const satisfies Record<string, UomActivityAction>;

export const UOM_MEASURE_ACTIVITY_ACTIONS = [
  'uom_measure.added',
  'uom_measure.changed',
  'uom_measure.made_physical',
  'uom_measure.removed',
] as const;
export type UomMeasureActivityAction = (typeof UOM_MEASURE_ACTIVITY_ACTIONS)[number];
export const UomMeasureActivityActionValues = {
  ADDED: 'uom_measure.added',
  CHANGED: 'uom_measure.changed',
  MADE_PHYSICAL: 'uom_measure.made_physical',
  REMOVED: 'uom_measure.removed',
} as const satisfies Record<string, UomMeasureActivityAction>;

type NoParams = Record<string, never>;

export type UomActivityJoinedUnit = ActivityRef & { baseUomQty: number; uomQty: number };

export interface UomActivityParamsByAction {
  // `measure` is null for a packing unit. `tookOver` names the organization's own unit a standard
  // one replaced, keeping its quantities
  'uom.added': {
    measure: ActivityRef | null;
    baseUnit: ActivityRef | null;
    baseUomQty: number;
    uomQty: number;
    tookOver: string | null;
  };
  'uom.changed': NoParams;
  'uom.removed': NoParams;
}

export interface UomMeasureActivityParamsByAction {
  // `code` and `isPhysical` are only on measures created before the standard list
  'uom_measure.added': { code?: string; isPhysical?: boolean };
  'uom_measure.changed': NoParams;
  'uom_measure.made_physical': { baseUnit: ActivityRef | null; joinedUnits: UomActivityJoinedUnit[] };
  'uom_measure.removed': NoParams;
}

export type UomActivityEntry = ActivityEntry<UomActivityParamsByAction>;
export type UomMeasureActivityEntry = ActivityEntry<UomMeasureActivityParamsByAction>;

// Returns the activity subject of a unit of measure
export function uomActivitySubject(uomId: string): CommerceActivitySubject<'UOM'> {
  return { type: CommerceActivitySubjectTypeValues.UOM, id: uomId };
}

// Returns the activity subject of a measure
export function uomMeasureActivitySubject(measureId: string): CommerceActivitySubject<'UOM_MEASURE'> {
  return { type: CommerceActivitySubjectTypeValues.UOM_MEASURE, id: measureId };
}
