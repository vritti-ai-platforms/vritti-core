import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import type { ActivityAmount, ActivityAmountChange } from './amounts';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const IMPORT_CONSIGNMENT_ACTIVITY_ACTIONS = [
  'import_consignment.created',
  'import_consignment.changed',
  'import_consignment.status_changed',
  'import_consignment.deliveries_added',
  'import_consignment.delivery_removed',
  'import_consignment.goods_changed',
  'import_consignment.cost_added',
  'import_consignment.cost_changed',
  'import_consignment.cost_removed',
  'import_consignment.declaration_drafted',
  'import_consignment.declaration_changed',
  'import_consignment.customs_value_set',
  'import_consignment.charge_assessed',
  'import_consignment.declaration_posted',
  'import_consignment.duty_paid',
  'import_consignment.declaration_deleted',
  'import_consignment.deleted',
] as const;
export type ImportConsignmentActivityAction = (typeof IMPORT_CONSIGNMENT_ACTIVITY_ACTIONS)[number];
export const ImportConsignmentActivityActionValues = {
  CREATED: 'import_consignment.created',
  CHANGED: 'import_consignment.changed',
  STATUS_CHANGED: 'import_consignment.status_changed',
  DELIVERIES_ADDED: 'import_consignment.deliveries_added',
  DELIVERY_REMOVED: 'import_consignment.delivery_removed',
  GOODS_CHANGED: 'import_consignment.goods_changed',
  COST_ADDED: 'import_consignment.cost_added',
  COST_CHANGED: 'import_consignment.cost_changed',
  COST_REMOVED: 'import_consignment.cost_removed',
  DECLARATION_DRAFTED: 'import_consignment.declaration_drafted',
  DECLARATION_CHANGED: 'import_consignment.declaration_changed',
  CUSTOMS_VALUE_SET: 'import_consignment.customs_value_set',
  CHARGE_ASSESSED: 'import_consignment.charge_assessed',
  DECLARATION_POSTED: 'import_consignment.declaration_posted',
  DUTY_PAID: 'import_consignment.duty_paid',
  DECLARATION_DELETED: 'import_consignment.declaration_deleted',
  DELETED: 'import_consignment.deleted',
} as const satisfies Record<string, ImportConsignmentActivityAction>;

type NoParams = Record<string, never>;

export type ImportConsignmentActivityStatus = 'PLANNED' | 'IN_TRANSIT' | 'AT_CUSTOMS' | 'CLEARED';
export type ImportConsignmentActivityCost = 'FREIGHT' | 'INSURANCE' | 'CUSTOMS';

export interface ImportConsignmentActivityParamsByAction {
  'import_consignment.created': { deliveries: ActivityRef[] };
  'import_consignment.changed': NoParams;
  'import_consignment.status_changed': { from: ImportConsignmentActivityStatus; to: ImportConsignmentActivityStatus };
  'import_consignment.deliveries_added': { deliveries: ActivityRef[] };
  'import_consignment.delivery_removed': { delivery: ActivityRef };
  // `goods` is the consignment line, named by its item
  'import_consignment.goods_changed': { goods: ActivityRef };
  'import_consignment.cost_added': {
    category: ImportConsignmentActivityCost;
    biller: ActivityRef;
    amount: ActivityAmount;
  };
  'import_consignment.cost_changed': {
    category: ImportConsignmentActivityCost;
    biller: ActivityRef;
    amount: ActivityAmountChange | null;
  };
  'import_consignment.cost_removed': {
    category: ImportConsignmentActivityCost;
    biller: ActivityRef;
    amount: ActivityAmount;
  };
  // `amends` is the declaration customs assessed again
  'import_consignment.declaration_drafted': { declaration: ActivityRef; amends: ActivityRef | null };
  'import_consignment.declaration_changed': { declaration: ActivityRef };
  'import_consignment.customs_value_set': {
    declaration: ActivityRef;
    goods: ActivityRef;
    value: ActivityAmountChange;
  };
  'import_consignment.charge_assessed': {
    declaration: ActivityRef;
    goods: ActivityRef;
    charge: string;
    amount: ActivityAmountChange;
  };
  'import_consignment.declaration_posted': { declaration: ActivityRef; total: ActivityAmount | null };
  'import_consignment.duty_paid': { declaration: ActivityRef; paidOn: string; reference: string | null };
  'import_consignment.declaration_deleted': { declaration: ActivityRef };
  'import_consignment.deleted': NoParams;
}

export type ImportConsignmentActivityEntry = ActivityEntry<ImportConsignmentActivityParamsByAction>;

// Returns the activity subject of an import consignment
export function importConsignmentActivitySubject(consignmentId: string): CommerceActivitySubject<'IMPORT_CONSIGNMENT'> {
  return { type: CommerceActivitySubjectTypeValues.IMPORT_CONSIGNMENT, id: consignmentId };
}
