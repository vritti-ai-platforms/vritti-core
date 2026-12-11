import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';

export const SourcingRuleKindValues = {
  PREFERRED: 'PREFERRED',
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
} as const;
export type SourcingRuleKind = (typeof SourcingRuleKindValues)[keyof typeof SourcingRuleKindValues];

export const SOURCING_RULE_KIND_LABELS: Record<SourcingRuleKind, string> = {
  PREFERRED: 'Preferred',
  ALLOWED: 'Allowed',
  BLOCKED: 'Blocked',
};

export const SourcingRuleValidityValues = {
  IN_FORCE: 'IN_FORCE',
  SCHEDULED: 'SCHEDULED',
  ENDED: 'ENDED',
} as const;
export type SourcingRuleValidity = (typeof SourcingRuleValidityValues)[keyof typeof SourcingRuleValidityValues];

export const SOURCING_RULE_VALIDITY_LABELS: Record<SourcingRuleValidity, string> = {
  IN_FORCE: 'In force',
  SCHEDULED: 'Scheduled',
  ENDED: 'Ended',
};

export const SourcingRuleNeedValues = {
  REQUIRED: 'REQUIRED',
  NOT_REQUIRED: 'NOT_REQUIRED',
} as const;
export type SourcingRuleNeed = (typeof SourcingRuleNeedValues)[keyof typeof SourcingRuleNeedValues];

export const SOURCING_RULE_NEED_LABELS: Record<SourcingRuleNeed, string> = {
  REQUIRED: 'Needs a rule',
  NOT_REQUIRED: "Doesn't need a rule",
};

// A site's sourcing rule for one of its items: which supplier it may, should or must not buy the item from, and when
export interface SourcingRuleRow {
  id: string;
  legalEntityId: string;
  siteId: string;
  inventoryItemId: string;
  supplierId: string;
  rule: SourcingRuleKind;
  validity: SourcingRuleValidity;
  validFrom: string | null;
  validTo: string | null;
  createdAt: string;
  updatedAt: string;
}

// A supplier's rule at one of the purchasing org's sites, as the purchasing org reads it
export interface SupplierSourcingRuleTableRow extends SourcingRuleRow {
  inventoryItemName: string;
  siteName: string;
  siteCode: string;
  sourcingRulesRequired: boolean | null;
  siteSourcingRulesRequired: boolean;
}

export type SupplierSourcingRulesTableResponse = TableResponse<SupplierSourcingRuleTableRow>;

// An item's rule at the site, naming the supplier and the units it sells the item in
export interface ItemSourcingRuleTableRow extends SourcingRuleRow {
  supplierName: string;
  supplierCode: string;
  unitSymbols: string[];
}

export type ItemSourcingRulesTableResponse = TableResponse<ItemSourcingRuleTableRow>;

// A rule's validity: yyyy-MM-dd days, either end open, the end never before the start
const validityInOrder = {
  check: (data: { validFrom?: string | null; validTo?: string | null }) =>
    !data.validFrom || !data.validTo || data.validTo >= data.validFrom,
  params: { message: 'The end must be on or after the start', path: ['validTo'] },
};

const ruleField = z.enum(SourcingRuleKindValues);

export const addSourcingRulesSchema = z
  .object({
    supplierIds: z.array(z.uuid(), { error: 'Select at least one supplier' }).min(1, 'Select at least one supplier'),
    rule: ruleField,
    validFrom: z.string().nullish(),
    validTo: z.string().nullish(),
  })
  .refine(validityInOrder.check, validityInOrder.params);

export const updateSourcingRulesSchema = z
  .object({
    rule: ruleField,
    validFrom: z.string().nullish(),
    validTo: z.string().nullish(),
  })
  .refine(validityInOrder.check, validityInOrder.params);

export type AddSourcingRulesFormData = z.infer<typeof addSourcingRulesSchema>;
export type UpdateSourcingRulesFormData = z.infer<typeof updateSourcingRulesSchema>;

export interface AddSourcingRulesPayload {
  supplierIds: string[];
  rule: SourcingRuleKind;
  validFrom?: string | null;
  validTo?: string | null;
}

export interface UpdateSourcingRulesPayload {
  ids: string[];
  rule?: SourcingRuleKind;
  validFrom?: string | null;
  validTo?: string | null;
}

export interface SourcingRulesAddPreview {
  newCount: number;
  existingCount: number;
  replacedPreferredSupplierName: string | null;
  notOrderableSupplierNames: string[];
}
