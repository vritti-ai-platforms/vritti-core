import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const UOM_ACTIVITY_ACTIONS = [
  'uom.created',
  'uom.changed',
  'uom.deleted',
  'uom.turned_on',
  'uom.turned_off',
] as const;
export type UomActivityAction = (typeof UOM_ACTIVITY_ACTIONS)[number];
export const UomActivityActionValues = {
  CREATED: 'uom.created',
  CHANGED: 'uom.changed',
  DELETED: 'uom.deleted',
  TURNED_ON: 'uom.turned_on',
  TURNED_OFF: 'uom.turned_off',
} as const satisfies Record<string, UomActivityAction>;

export const UOM_DIMENSION_ACTIVITY_ACTIONS = [
  'uom_dimension.created',
  'uom_dimension.changed',
  'uom_dimension.made_physical',
  'uom_dimension.deleted',
] as const;
export type UomDimensionActivityAction = (typeof UOM_DIMENSION_ACTIVITY_ACTIONS)[number];
export const UomDimensionActivityActionValues = {
  CREATED: 'uom_dimension.created',
  CHANGED: 'uom_dimension.changed',
  MADE_PHYSICAL: 'uom_dimension.made_physical',
  DELETED: 'uom_dimension.deleted',
} as const satisfies Record<string, UomDimensionActivityAction>;

type NoParams = Record<string, never>;

export type UomActivityJoinedUnit = ActivityRef & { baseUomQty: number; uomQty: number };

export interface UomActivityParamsByAction {
  // `dimension` is the unit's measure, none for a packing unit
  'uom.created': { dimension: ActivityRef | null; baseUnit: ActivityRef | null; baseUomQty: number; uomQty: number };
  'uom.changed': NoParams;
  'uom.deleted': NoParams;
  // `tookOver` names the organization's own unit the standard one replaced, keeping its quantities
  'uom.turned_on': {
    dimension: ActivityRef | null;
    baseUnit: ActivityRef | null;
    baseUomQty: number;
    uomQty: number;
    tookOver: string | null;
  };
  'uom.turned_off': NoParams;
}

export interface UomDimensionActivityParamsByAction {
  // `code` and `isPhysical` are only on measures created before the standard list
  'uom_dimension.created': { code?: string; isPhysical?: boolean };
  'uom_dimension.changed': NoParams;
  'uom_dimension.made_physical': { baseUnit: ActivityRef | null; joinedUnits: UomActivityJoinedUnit[] };
  'uom_dimension.deleted': NoParams;
}

export type UomActivityEntry = ActivityEntry<UomActivityParamsByAction>;
export type UomDimensionActivityEntry = ActivityEntry<UomDimensionActivityParamsByAction>;

// Returns the activity subject of a unit of measure
export function uomActivitySubject(uomId: string): CommerceActivitySubject<'UOM'> {
  return { type: CommerceActivitySubjectTypeValues.UOM, id: uomId };
}

// Returns the activity subject of a measure; it keeps the name it was first recorded under
export function uomDimensionActivitySubject(measureId: string): CommerceActivitySubject<'UOM_DIMENSION'> {
  return { type: CommerceActivitySubjectTypeValues.UOM_DIMENSION, id: measureId };
}
