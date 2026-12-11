import type { SupplierSourcingRuleTableRowDto } from '@domain/supplier-items/dto/entity/sourcing-rule.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';

@Injectable()
export class PoSupplierSourcingRulesService {
  constructor(private readonly supplierItems: SupplierItemsDomainService) {}

  // Returns one page of the supplier's sourcing rules at the site the table's context names, one of the purchasing
  // org's sites
  findForTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierSourcingRuleTableRowDto[]; count: number }> {
    return this.supplierItems.findSourcingRulesForTable(supplierId, state);
  }
}
