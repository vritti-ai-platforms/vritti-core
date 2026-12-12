import type { MoveType } from '@vritti/quantum-ui/DataTable';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';

// What a site's rule says: the supplier may (allowed — it then has a place in the item's order) or must not be bought from
export const SourcingRuleValues = {
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
} as const;
export type SourcingRule = (typeof SourcingRuleValues)[keyof typeof SourcingRuleValues];

export const SOURCING_RULE_LABELS: Record<SourcingRule, string> = {
  ALLOWED: 'Allowed',
  BLOCKED: 'Blocked',
};

// The rule filter's choices: a rule on the as-of day, or none set then
export const SourcingRuleStateValues = { ...SourcingRuleValues, NOT_SET: 'NOT_SET' } as const;
export type SourcingRuleState = (typeof SourcingRuleStateValues)[keyof typeof SourcingRuleStateValues];

export const SOURCING_RULE_STATE_LABELS: Record<SourcingRuleState, string> = {
  ...SOURCING_RULE_LABELS,
  NOT_SET: 'Not set',
};

// The position filter's choices; the last stands for that position and every one after it
export const SOURCING_RULE_POSITION_OPTIONS = [
  { value: '1', label: '#1 · preferred' },
  { value: '2', label: '#2' },
  { value: '3', label: '#3' },
  { value: '4', label: '#4 and below' },
];

// One piece of a supplier's rule over which its place in the order does not change
export interface SourcingRuleSegment {
  ruleId: string;
  rule: SourcingRule;
  from: string | null;
  to: string | null;
  // 1 = the preferred supplier then; null on a blocked rule
  position: number | null;
  // the rule's own period, which editing it changes
  ruleFrom: string | null;
  ruleTo: string | null;
}

// One supplier's sourcing rules for one item at the site: a row of the item's timeline (a supplier) or of the
// supplier's (an item)
export interface SourcingRuleTimelineRow {
  key: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  unitSymbols: string[];
  orderable: boolean;
  ruleOnAsOf: SourcingRule | null;
  positionOnAsOf: number | null;
  // whether the site requires a sourcing rule for the item: its own setting (null where it doesn't carry the item),
  // or every item's
  sourcingRulesRequired: boolean | null;
  siteSourcingRulesRequired: boolean;
  segments: SourcingRuleSegment[];
}

export type SourcingRuleTimelineTableResponse = TableResponse<SourcingRuleTimelineRow>;

// A supplier a change touches, before and after
export interface SourcingRuleChange {
  supplierId: string;
  supplierName: string;
  before: SourcingRuleSegment[];
  after: SourcingRuleSegment[];
}

export interface SourcingRulesChangePreview {
  changes: SourcingRuleChange[];
  notOrderableSupplierNames: string[];
}

// The stretch a dragged order holds for: from the day it last changed (null: the start) until the day before it next
// changes (null: no end)
export interface SourcingRuleMoveDefaults {
  from: string | null;
  until: string | null;
}

// A rule's validity: yyyy-MM-dd days, either end open, the end never before the start
const validityInOrder = {
  check: (data: { validFrom?: string | null; validTo?: string | null }) =>
    !data.validFrom || !data.validTo || data.validTo >= data.validFrom,
  params: { message: 'The end must be on or after the start', path: ['validTo'] },
};

const ruleField = z.enum(SourcingRuleValues);

export const addSourcingRulesSchema = z
  .object({
    supplierIds: z.array(z.uuid(), { error: 'Select at least one supplier' }).min(1, 'Select at least one supplier'),
    rule: ruleField,
    validFrom: z.string().nullish(),
    validTo: z.string().nullish(),
  })
  .refine(validityInOrder.check, validityInOrder.params);

export const updateSourcingRuleSchema = z
  .object({
    rule: ruleField,
    validFrom: z.string().nullish(),
    validTo: z.string().nullish(),
  })
  .refine(validityInOrder.check, validityInOrder.params);

export const moveSourcingRuleSchema = z
  .object({
    from: z.string().nullish(),
    until: z.string().nullish(),
  })
  .refine((data) => !data.from || !data.until || data.until >= data.from, {
    message: 'The end must be on or after the start',
    path: ['until'],
  });

export type AddSourcingRulesFormData = z.infer<typeof addSourcingRulesSchema>;
export type UpdateSourcingRuleFormData = z.infer<typeof updateSourcingRuleSchema>;
export type MoveSourcingRuleFormData = z.infer<typeof moveSourcingRuleSchema>;

export interface AddSourcingRulesPayload {
  supplierIds: string[];
  rule: SourcingRule;
  validFrom?: string | null;
  validTo?: string | null;
}

export interface UpdateSourcingRulePayload {
  rule: SourcingRule;
  validFrom?: string | null;
  validTo?: string | null;
}

export interface MoveSourcingRulePayload {
  supplierId: string;
  anchorSupplierId: string;
  type: MoveType;
  from?: string | null;
  until?: string | null;
}
