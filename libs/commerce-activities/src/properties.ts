import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const PROPERTY_ACTIVITY_ACTIONS = [
  'property.created',
  'property.changed',
  'property.activated',
  'property.deactivated',
  'property.values_changed',
  'property.deleted',
] as const;
export type PropertyActivityAction = (typeof PROPERTY_ACTIVITY_ACTIONS)[number];
export const PropertyActivityActionValues = {
  CREATED: 'property.created',
  CHANGED: 'property.changed',
  ACTIVATED: 'property.activated',
  DEACTIVATED: 'property.deactivated',
  VALUES_CHANGED: 'property.values_changed',
  DELETED: 'property.deleted',
} as const satisfies Record<string, PropertyActivityAction>;

type NoParams = Record<string, never>;

export const PROPERTY_ACTIVITY_TYPES = ['TEXT', 'NUMBER', 'BOOLEAN', 'DATE', 'VALUE_LIST'] as const;
export type PropertyActivityType = (typeof PROPERTY_ACTIVITY_TYPES)[number];

export interface PropertyActivityRenamedValue {
  code: string;
  from: string;
  to: string;
}

export interface PropertyActivityParamsByAction {
  'property.created': { code: string; type: PropertyActivityType; unitGroup: ActivityRef | null };
  'property.changed': NoParams;
  'property.activated': NoParams;
  'property.deactivated': NoParams;
  'property.values_changed': { added: string[]; removed: string[]; renamed: PropertyActivityRenamedValue[] };
  'property.deleted': NoParams;
}

export type PropertyActivityEntry = ActivityEntry<PropertyActivityParamsByAction>;

// Returns the activity subject of a property
export function propertyActivitySubject(propertyId: string): CommerceActivitySubject<'PROPERTY'> {
  return { type: CommerceActivitySubjectTypeValues.PROPERTY, id: propertyId };
}
