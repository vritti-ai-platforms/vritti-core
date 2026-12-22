import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const UOM_ACTIVITY_ACTIONS = ['uom.created', 'uom.changed', 'uom.deleted'] as const;
export type UomActivityAction = (typeof UOM_ACTIVITY_ACTIONS)[number];
export const UomActivityActionValues = {
  CREATED: 'uom.created',
  CHANGED: 'uom.changed',
  DELETED: 'uom.deleted',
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
  'uom.created': { dimension: ActivityRef; baseUnit: ActivityRef | null; baseUomQty: number; uomQty: number };
  'uom.changed': NoParams;
  'uom.deleted': NoParams;
}

export interface UomDimensionActivityParamsByAction {
  'uom_dimension.created': { code: string; isPhysical: boolean };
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

// Returns the activity subject of a unit dimension
export function uomDimensionActivitySubject(dimensionId: string): CommerceActivitySubject<'UOM_DIMENSION'> {
  return { type: CommerceActivitySubjectTypeValues.UOM_DIMENSION, id: dimensionId };
}
