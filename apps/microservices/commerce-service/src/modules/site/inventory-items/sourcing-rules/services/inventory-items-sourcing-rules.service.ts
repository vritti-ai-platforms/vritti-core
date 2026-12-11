import type { ItemSourcingRuleTableRowDto } from '@domain/supplier-items/dto/entity/sourcing-rule.dto';
import type { SourcingRulesAddPreviewDto } from '@domain/supplier-items/dto/entity/sourcing-rules-add-preview.dto';
import type { AddSourcingRulesDto } from '@domain/supplier-items/dto/request/add-sourcing-rules.dto';
import type { DeleteSourcingRulesDto } from '@domain/supplier-items/dto/request/delete-sourcing-rules.dto';
import type { UpdateSourcingRulesDto } from '@domain/supplier-items/dto/request/update-sourcing-rules.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class InventoryItemsSourcingRulesService {
  constructor(private readonly supplierItems: SupplierItemsDomainService) {}

  // Adds the item's sourcing rules at the site for the given suppliers
  create(dto: AddSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    return this.supplierItems.createSourcingRules(dto, siteId);
  }

  // Changes the rule or validity of the item's sourcing rules at the site
  update(dto: UpdateSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    return this.supplierItems.updateSourcingRules(dto, siteId);
  }

  // Returns one page of the item's sourcing rules at the site
  findForTable(
    inventoryItemId: string,
    siteId: string,
    state: TableState,
  ): Promise<{ result: ItemSourcingRuleTableRowDto[]; count: number }> {
    return this.supplierItems.findItemSourcingRulesForTable(inventoryItemId, siteId, state);
  }

  // What adding the item's sourcing rules at the site would do, without adding them
  findAddPreview(dto: AddSourcingRulesDto, siteId: string): Promise<SourcingRulesAddPreviewDto> {
    return this.supplierItems.findSourcingRulesAddPreview(dto, siteId);
  }

  // Removes the item's sourcing rules at the site
  delete(dto: DeleteSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    return this.supplierItems.deleteSourcingRules(dto, siteId);
  }
}
