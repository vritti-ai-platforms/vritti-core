import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import type { ActivityAmount, ActivityAmountChange } from './amounts';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const IMPORT_CHARGE_ACTIVITY_ACTIONS = [
  'import_charge.created',
  'import_charge.changed',
  'import_charge.deleted',
] as const;
export type ImportChargeActivityAction = (typeof IMPORT_CHARGE_ACTIVITY_ACTIONS)[number];
export const ImportChargeActivityActionValues = {
  CREATED: 'import_charge.created',
  CHANGED: 'import_charge.changed',
  DELETED: 'import_charge.deleted',
} as const satisfies Record<string, ImportChargeActivityAction>;

export const IMPORT_TARIFF_ACTIVITY_ACTIONS = [
  'import_tariff.created',
  'import_tariff.changed',
  'import_tariff.deleted',
] as const;
export type ImportTariffActivityAction = (typeof IMPORT_TARIFF_ACTIVITY_ACTIONS)[number];
export const ImportTariffActivityActionValues = {
  CREATED: 'import_tariff.created',
  CHANGED: 'import_tariff.changed',
  DELETED: 'import_tariff.deleted',
} as const satisfies Record<string, ImportTariffActivityAction>;

export const IMPORT_VALUE_RULE_ACTIVITY_ACTIONS = [
  'import_value_rule.created',
  'import_value_rule.changed',
  'import_value_rule.deleted',
] as const;
export type ImportValueRuleActivityAction = (typeof IMPORT_VALUE_RULE_ACTIVITY_ACTIONS)[number];
export const ImportValueRuleActivityActionValues = {
  CREATED: 'import_value_rule.created',
  CHANGED: 'import_value_rule.changed',
  DELETED: 'import_value_rule.deleted',
} as const satisfies Record<string, ImportValueRuleActivityAction>;

type NoParams = Record<string, never>;

export interface ImportChargeActivityParamsByAction {
  'import_charge.created': { countryCode: string };
  'import_charge.changed': { minimum: ActivityAmountChange | null; maximum: ActivityAmountChange | null };
  'import_charge.deleted': { countryCode: string };
}

// What a tariff charges: a percentage, an amount per unit, or both
export interface ImportTariffActivityRate {
  percent: number | null;
  amount: ActivityAmount | null;
  unit: string | null;
}

export interface ImportTariffActivityParamsByAction {
  'import_tariff.created': {
    charge: ActivityRef;
    originCountryCode: string | null;
    rate: ImportTariffActivityRate;
    validFrom: string;
  };
  'import_tariff.changed': { charge: ActivityRef; amount: ActivityAmountChange | null };
  'import_tariff.deleted': { charge: ActivityRef; originCountryCode: string | null; rate: ImportTariffActivityRate };
}

export interface ImportValueRuleActivityParamsByAction {
  'import_value_rule.created': { includesFreight: boolean; includesInsurance: boolean };
  'import_value_rule.changed': NoParams;
  'import_value_rule.deleted': NoParams;
}

export type ImportChargeActivityEntry = ActivityEntry<ImportChargeActivityParamsByAction>;
export type ImportTariffActivityEntry = ActivityEntry<ImportTariffActivityParamsByAction>;
export type ImportValueRuleActivityEntry = ActivityEntry<ImportValueRuleActivityParamsByAction>;

// Returns the activity subject of an import charge
export function importChargeActivitySubject(chargeId: string): CommerceActivitySubject<'IMPORT_CHARGE'> {
  return { type: CommerceActivitySubjectTypeValues.IMPORT_CHARGE, id: chargeId };
}

// Returns the activity subject of an import tariff
export function importTariffActivitySubject(tariffId: string): CommerceActivitySubject<'IMPORT_TARIFF'> {
  return { type: CommerceActivitySubjectTypeValues.IMPORT_TARIFF, id: tariffId };
}

// Returns the activity subject of a country's customs value rule
export function importValueRuleActivitySubject(ruleId: string): CommerceActivitySubject<'IMPORT_VALUE_RULE'> {
  return { type: CommerceActivitySubjectTypeValues.IMPORT_VALUE_RULE, id: ruleId };
}
