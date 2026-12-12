import { type InventoryItemSourcingRule, type SourcingRule, SourcingRuleValues } from '@/db/schema';

export const SourcingRuleKindValues = {
  PREFERRED: 'PREFERRED',
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
} as const;
export type SourcingRuleKind = (typeof SourcingRuleKindValues)[keyof typeof SourcingRuleKindValues];

export const SourcingRuleValidityValues = {
  IN_FORCE: 'IN_FORCE',
  SCHEDULED: 'SCHEDULED',
  ENDED: 'ENDED',
} as const;
export type SourcingRuleValidity = (typeof SourcingRuleValidityValues)[keyof typeof SourcingRuleValidityValues];

export const SourcingRuleNeedValues = {
  REQUIRED: 'REQUIRED',
  NOT_REQUIRED: 'NOT_REQUIRED',
} as const;

// A site's sourcing rule for one of its items: which supplier it may or must not buy it from, and when; PREFERRED when
// the rule puts the supplier first in the item's order on the day it is read
export class SourcingRuleDto {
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

  // Maps a sourcing rule, its standing judged on a day
  static from(entity: InventoryItemSourcingRule, day: string, isPreferred: boolean): SourcingRuleDto {
    const dto = new SourcingRuleDto();
    dto.id = entity.id;
    dto.legalEntityId = entity.legalEntityId;
    dto.siteId = entity.siteId;
    dto.inventoryItemId = entity.inventoryItemId;
    dto.supplierId = entity.supplierId;
    dto.rule = SourcingRuleDto.kindOf(entity.rule, isPreferred);
    dto.validity = SourcingRuleDto.validityOn(entity, day);
    dto.validFrom = entity.validFrom;
    dto.validTo = entity.validTo;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }

  // How a rule reads: blocked, else preferred when it is first in the order on the day, else allowed
  static kindOf(rule: SourcingRule, isPreferred: boolean): SourcingRuleKind {
    if (rule === SourcingRuleValues.BLOCKED) return SourcingRuleKindValues.BLOCKED;
    return isPreferred ? SourcingRuleKindValues.PREFERRED : SourcingRuleKindValues.ALLOWED;
  }

  // Where the rule stands on a day against its validity
  static validityOn(row: Pick<InventoryItemSourcingRule, 'validFrom' | 'validTo'>, day: string): SourcingRuleValidity {
    if (row.validFrom && row.validFrom > day) return SourcingRuleValidityValues.SCHEDULED;
    if (row.validTo && row.validTo < day) return SourcingRuleValidityValues.ENDED;
    return SourcingRuleValidityValues.IN_FORCE;
  }
}
