import type { InventoryItemSourcingRule } from '@/db/schema';
import type {
  ItemSourcingRuleTableRow,
  SupplierSourcingRuleTableRow,
} from '../../repositories/sourcing-rules.repository';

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

// A site's sourcing rule for one of its items: which supplier it may, should or must not buy it from, and when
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
  static from(entity: InventoryItemSourcingRule, day: string): SourcingRuleDto {
    const dto = new SourcingRuleDto();
    dto.id = entity.id;
    dto.legalEntityId = entity.legalEntityId;
    dto.siteId = entity.siteId;
    dto.inventoryItemId = entity.inventoryItemId;
    dto.supplierId = entity.supplierId;
    dto.rule = SourcingRuleDto.ruleOf(entity);
    dto.validity = SourcingRuleDto.validityOn(entity, day);
    dto.validFrom = entity.validFrom;
    dto.validTo = entity.validTo;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }

  // The rule its flags make: blocked, else preferred, else allowed
  static ruleOf(row: Pick<InventoryItemSourcingRule, 'isPreferred' | 'isBlocked'>): SourcingRuleKind {
    if (row.isBlocked) return SourcingRuleKindValues.BLOCKED;
    return row.isPreferred ? SourcingRuleKindValues.PREFERRED : SourcingRuleKindValues.ALLOWED;
  }

  // Where the rule stands on a day against its validity
  static validityOn(row: Pick<InventoryItemSourcingRule, 'validFrom' | 'validTo'>, day: string): SourcingRuleValidity {
    if (row.validFrom && row.validFrom > day) return SourcingRuleValidityValues.SCHEDULED;
    if (row.validTo && row.validTo < day) return SourcingRuleValidityValues.ENDED;
    return SourcingRuleValidityValues.IN_FORCE;
  }
}

// A supplier's sourcing rule at one of the sites the purchasing org reads, naming the item and whether the site
// requires rules for it
export class SupplierSourcingRuleTableRowDto extends SourcingRuleDto {
  inventoryItemName: string;
  sourcingRulesRequired: boolean | null;
  siteSourcingRulesRequired: boolean;

  static fromRow(row: SupplierSourcingRuleTableRow, day: string): SupplierSourcingRuleTableRowDto {
    const dto = Object.assign(new SupplierSourcingRuleTableRowDto(), SourcingRuleDto.from(row, day));
    dto.inventoryItemName = row.inventoryItemName;
    dto.sourcingRulesRequired = row.sourcingRulesRequired;
    dto.siteSourcingRulesRequired = row.siteSourcingRulesRequired;
    return dto;
  }
}

// An item's sourcing rule at the site, naming the supplier and the units it sells the item in
export class ItemSourcingRuleTableRowDto extends SourcingRuleDto {
  supplierName: string;
  supplierCode: string;
  unitSymbols: string[];

  static fromRow(row: ItemSourcingRuleTableRow, day: string): ItemSourcingRuleTableRowDto {
    const dto = Object.assign(new ItemSourcingRuleTableRowDto(), SourcingRuleDto.from(row, day));
    dto.supplierName = row.supplierName;
    dto.supplierCode = row.supplierCode;
    dto.unitSymbols = row.unitSymbols;
    return dto;
  }
}
