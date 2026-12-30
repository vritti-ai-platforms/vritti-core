import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import type { ActivityAmount, ActivityAmountChange } from './amounts';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const TAX_GROUP_ACTIVITY_ACTIONS = [
  'tax_group.created',
  'tax_group.changed',
  'tax_group.activated',
  'tax_group.deactivated',
  'tax_group.rate_added',
  'tax_group.rate_changed',
  'tax_group.rate_removed',
  'tax_group.deleted',
] as const;
export type TaxGroupActivityAction = (typeof TAX_GROUP_ACTIVITY_ACTIONS)[number];
export const TaxGroupActivityActionValues = {
  CREATED: 'tax_group.created',
  CHANGED: 'tax_group.changed',
  ACTIVATED: 'tax_group.activated',
  DEACTIVATED: 'tax_group.deactivated',
  RATE_ADDED: 'tax_group.rate_added',
  RATE_CHANGED: 'tax_group.rate_changed',
  RATE_REMOVED: 'tax_group.rate_removed',
  DELETED: 'tax_group.deleted',
} as const satisfies Record<string, TaxGroupActivityAction>;

type NoParams = Record<string, never>;

// What a rate charges, where and when: a percentage, or an amount per measure; no jurisdiction means the whole country
export interface TaxGroupActivityRate {
  component: ActivityRef;
  jurisdiction: ActivityRef | null;
  originJurisdiction: ActivityRef | null;
  percent: number | null;
  amount: ActivityAmount | null;
  measure: string | null;
  validFrom: string;
  validTo: string | null;
}

export interface TaxGroupActivityParamsByAction {
  'tax_group.created': { countryCode: string; code: string; isActive: boolean };
  'tax_group.changed': NoParams;
  'tax_group.activated': NoParams;
  'tax_group.deactivated': NoParams;
  'tax_group.rate_added': { rate: TaxGroupActivityRate; endedRate: TaxGroupActivityRate | null };
  'tax_group.rate_changed': {
    component: ActivityRef;
    jurisdiction: ActivityRef | null;
    amount: ActivityAmountChange | null;
  };
  'tax_group.rate_removed': { rate: TaxGroupActivityRate };
  'tax_group.deleted': NoParams;
}

export type TaxGroupActivityEntry = ActivityEntry<TaxGroupActivityParamsByAction>;

// Returns the activity subject of a tax group
export function taxGroupActivitySubject(taxGroupId: string): CommerceActivitySubject<'TAX_GROUP'> {
  return { type: CommerceActivitySubjectTypeValues.TAX_GROUP, id: taxGroupId };
}
