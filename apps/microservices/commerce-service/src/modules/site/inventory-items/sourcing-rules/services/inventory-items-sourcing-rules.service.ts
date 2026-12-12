import type {
  SourcingRuleMoveDefaultsDto,
  SourcingRulesChangePreviewDto,
  SourcingRuleTimelineRowDto,
} from '@domain/supplier-items/dto/entity/sourcing-rule-timeline.dto';
import type { AddSourcingRulesDto } from '@domain/supplier-items/dto/request/add-sourcing-rules.dto';
import type { DeleteSourcingRuleDto } from '@domain/supplier-items/dto/request/delete-sourcing-rule.dto';
import type { MoveSourcingRuleDto } from '@domain/supplier-items/dto/request/move-sourcing-rule.dto';
import type { UpdateSourcingRuleDto } from '@domain/supplier-items/dto/request/update-sourcing-rule.dto';
import { SourcingRulesDomainService } from '@domain/supplier-items/services/sourcing-rules.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class InventoryItemsSourcingRulesService {
  constructor(private readonly sourcingRules: SourcingRulesDomainService) {}

  // Adds a rule for each supplier over the period
  create(dto: AddSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    return this.sourcingRules.create(dto, siteId);
  }

  // Changes one rule's rule or period
  update(dto: UpdateSourcingRuleDto, siteId: string): Promise<SuccessResponseDto> {
    return this.sourcingRules.update(dto, siteId);
  }

  // Moves a supplier in the item's order over a period
  move(dto: MoveSourcingRuleDto, siteId: string): Promise<SuccessResponseDto> {
    return this.sourcingRules.move(dto, siteId);
  }

  // Returns one page of the item's sourcing timeline at the site
  findForTable(
    inventoryItemId: string,
    siteId: string,
    state: TableState,
  ): Promise<{ result: SourcingRuleTimelineRowDto[]; count: number }> {
    return this.sourcingRules.findTimelineForTable({ inventoryItemId }, siteId, state);
  }

  // What adding the rules would do
  findAddPreview(dto: AddSourcingRulesDto, siteId: string): Promise<SourcingRulesChangePreviewDto> {
    return this.sourcingRules.findAddPreview(dto, siteId);
  }

  // What changing one rule would do
  findUpdatePreview(dto: UpdateSourcingRuleDto, siteId: string): Promise<SourcingRulesChangePreviewDto> {
    return this.sourcingRules.findUpdatePreview(dto, siteId);
  }

  // What moving a supplier would do
  findMovePreview(dto: MoveSourcingRuleDto, siteId: string): Promise<SourcingRulesChangePreviewDto> {
    return this.sourcingRules.findMovePreview(dto, siteId);
  }

  // Where a move from a day ends by default
  findMoveDefaults(inventoryItemId: string, siteId: string, on: string): Promise<SourcingRuleMoveDefaultsDto> {
    return this.sourcingRules.findMoveDefaults(inventoryItemId, siteId, on);
  }

  // Removes one rule
  delete(dto: DeleteSourcingRuleDto, siteId: string): Promise<SuccessResponseDto> {
    return this.sourcingRules.delete(dto, siteId);
  }
}
