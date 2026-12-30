import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const TAX_CLASS_ACTIVITY_ACTIONS = [
  'tax_class.created',
  'tax_class.changed',
  'tax_class.activated',
  'tax_class.deactivated',
  'tax_class.group_mapped',
  'tax_class.group_mapping_changed',
  'tax_class.group_unmapped',
  'tax_class.deleted',
] as const;
export type TaxClassActivityAction = (typeof TAX_CLASS_ACTIVITY_ACTIONS)[number];
export const TaxClassActivityActionValues = {
  CREATED: 'tax_class.created',
  CHANGED: 'tax_class.changed',
  ACTIVATED: 'tax_class.activated',
  DEACTIVATED: 'tax_class.deactivated',
  GROUP_MAPPED: 'tax_class.group_mapped',
  GROUP_MAPPING_CHANGED: 'tax_class.group_mapping_changed',
  GROUP_UNMAPPED: 'tax_class.group_unmapped',
  DELETED: 'tax_class.deleted',
} as const satisfies Record<string, TaxClassActivityAction>;

type NoParams = Record<string, never>;

export type TaxClassActivityAmount = { currency: string; value: string };

export type TaxClassActivityMapping = {
  group: ActivityRef;
  countryCode: string;
  maxUnitPrice: TaxClassActivityAmount | null;
  validFrom: string;
  validTo: string | null;
};

export interface TaxClassActivityParamsByAction {
  'tax_class.created': { code: string; isActive: boolean };
  'tax_class.changed': NoParams;
  'tax_class.activated': NoParams;
  'tax_class.deactivated': NoParams;
  'tax_class.group_mapped': { mapping: TaxClassActivityMapping; endedMapping: TaxClassActivityMapping | null };
  'tax_class.group_mapping_changed': { group: ActivityRef; countryCode: string };
  'tax_class.group_unmapped': { mapping: TaxClassActivityMapping };
  'tax_class.deleted': NoParams;
}

export type TaxClassActivityEntry = ActivityEntry<TaxClassActivityParamsByAction>;

// Returns the activity subject of a tax class
export function taxClassActivitySubject(taxClassId: string): CommerceActivitySubject<'TAX_CLASS'> {
  return { type: CommerceActivitySubjectTypeValues.TAX_CLASS, id: taxClassId };
}
