import type { SourcingRuleTimelineRowDto } from '@domain/supplier-items/dto/entity/sourcing-rule-timeline.dto';
import { SourcingRulesDomainService } from '@domain/supplier-items/services/sourcing-rules.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';

@Injectable()
export class PoSupplierSourcingRulesService {
  constructor(private readonly sourcingRules: SourcingRulesDomainService) {}

  // Returns one page of the supplier's sourcing timeline at the site the table's context names, one of the purchasing
  // org's sites: a row per item it sells that the site carries, or has a rule for there; none until a site is picked
  findForTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SourcingRuleTimelineRowDto[]; count: number }> {
    const siteId = state.filters.context.find((condition) => condition.field === 'site')?.value;
    if (typeof siteId !== 'string' || !siteId) return Promise.resolve({ result: [], count: 0 });
    return this.sourcingRules.findTimelineForTable({ supplierId }, siteId, state);
  }
}
