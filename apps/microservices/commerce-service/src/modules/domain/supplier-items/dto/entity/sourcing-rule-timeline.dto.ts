import type { PositionedSegment, TimelineRule } from '@vritti/api-sdk/ordering';
import type { SourcingRule } from '@/db/schema';
import type { SourcingTimelineRow } from '../../repositories/sourcing-timeline.repository';

// A sourcing rule as the ordering timeline sees it: owner = supplier, kind = rule, key = order key
export type RuleOnTimeline = TimelineRule & { id: string; kind: SourcingRule };

// One piece of a supplier's rule over which its place in the order does not change
export class SourcingRuleSegmentDto {
  ruleId: string;
  rule: SourcingRule;
  from: string | null;
  to: string | null;
  // 1 = the preferred supplier then; null on a blocked rule
  position: number | null;
  // the rule's own period, which editing it changes
  ruleFrom: string | null;
  ruleTo: string | null;

  static from(segment: PositionedSegment<RuleOnTimeline>): SourcingRuleSegmentDto {
    const dto = new SourcingRuleSegmentDto();
    dto.ruleId = segment.rule.id;
    dto.rule = segment.rule.kind;
    dto.from = segment.from;
    dto.to = segment.to;
    dto.position = segment.position;
    dto.ruleFrom = segment.rule.from;
    dto.ruleTo = segment.rule.to;
    return dto;
  }
}

// A supplier of the item's sourcing timeline at the site: its rules over time, and where it stands on the as-of day
export class SourcingRuleTimelineRowDto {
  // one supplier's rules for one item at the site: a row of the item's timeline (a supplier) or of the supplier's (an
  // item)
  key: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  unitSymbols: string[];
  // a purchasing org serving the site can buy from it
  orderable: boolean;
  // its rule on the as-of day, null when none is set then
  ruleOnAsOf: SourcingRule | null;
  positionOnAsOf: number | null;
  // whether the site requires a sourcing rule for the item — its own setting (null where it doesn't carry the item)
  // or every item's
  sourcingRulesRequired: boolean | null;
  siteSourcingRulesRequired: boolean;
  segments: SourcingRuleSegmentDto[];

  static from(supplier: SourcingTimelineRow, segments: SourcingRuleSegmentDto[]): SourcingRuleTimelineRowDto {
    const dto = new SourcingRuleTimelineRowDto();
    dto.key = `${supplier.supplierId}:${supplier.inventoryItemId}`;
    dto.supplierId = supplier.supplierId;
    dto.supplierName = supplier.supplierName;
    dto.supplierCode = supplier.supplierCode;
    dto.inventoryItemId = supplier.inventoryItemId;
    dto.inventoryItemName = supplier.inventoryItemName;
    dto.unitSymbols = supplier.unitSymbols;
    dto.orderable = supplier.orderable;
    dto.ruleOnAsOf = supplier.ruleOnAsOf;
    dto.positionOnAsOf = supplier.positionOnAsOf;
    dto.sourcingRulesRequired = supplier.sourcingRulesRequired;
    dto.siteSourcingRulesRequired = supplier.siteSourcingRulesRequired;
    dto.segments = segments;
    return dto;
  }
}

// A supplier a change touches: its rules before and after, as the timeline draws them
export class SourcingRuleChangeDto {
  supplierId: string;
  supplierName: string;
  before: SourcingRuleSegmentDto[];
  after: SourcingRuleSegmentDto[];
}

// What a change to an item's sourcing rules at the site would do, without doing it
export class SourcingRulesChangePreviewDto {
  changes: SourcingRuleChangeDto[];
  // allowed suppliers no purchasing org serving the site can buy from yet
  notOrderableSupplierNames: string[];
}

// Where a drag's move applies by default: the stretch the dragged order holds for, from the day it last changed (null:
// from the start) until the day before it next changes (null: no end)
export class SourcingRuleMoveDefaultsDto {
  from: string | null;
  until: string | null;
}
