import type {
  SourcingRuleMoveDefaultsDto,
  SourcingRulesChangePreviewDto,
  SourcingRuleTimelineRowDto,
} from '@domain/supplier-items/dto/entity/sourcing-rule-timeline.dto';
import { AddSourcingRulesDto } from '@domain/supplier-items/dto/request/add-sourcing-rules.dto';
import { DeleteSourcingRuleDto } from '@domain/supplier-items/dto/request/delete-sourcing-rule.dto';
import { MoveSourcingRuleDto } from '@domain/supplier-items/dto/request/move-sourcing-rule.dto';
import { SourcingRuleMoveDefaultsQueryDto } from '@domain/supplier-items/dto/request/sourcing-rule-move-defaults.dto';
import { UpdateSourcingRuleDto } from '@domain/supplier-items/dto/request/update-sourcing-rule.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { InventoryItemsSourcingRulesService } from './services/inventory-items-sourcing-rules.service';

// The site's sourcing rules for one of its items, kept as a timeline: which suppliers it may or must not buy the item
// from over time, and in what order (the first is the preferred one)
@Controller()
export class InventoryItemsSourcingRulesController {
  private readonly logger = new Logger(InventoryItemsSourcingRulesController.name);

  constructor(private readonly service: InventoryItemsSourcingRulesService) {}

  // Adds a rule for each supplier over the period
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.create' })
  create(@Payload() dto: AddSourcingRulesDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.create — inventoryItemId: ${dto.inventoryItemId}`);
    return this.service.create(dto, headers.siteId);
  }

  // Changes one rule's rule or period
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.update' })
  update(@Payload() dto: UpdateSourcingRuleDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.update — id: ${dto.id}`);
    return this.service.update(dto, headers.siteId);
  }

  // Moves a supplier right before or right after another in the item's order, over a period
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.move' })
  move(@Payload() dto: MoveSourcingRuleDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.move — supplierId: ${dto.supplierId}`);
    return this.service.move(dto, headers.siteId);
  }

  // Returns one page of the item's sourcing timeline at the site: a row per supplier
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.table' })
  table(
    @Payload() data: { inventoryItemId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SourcingRuleTimelineRowDto[]; count: number }> {
    const { inventoryItemId, ...state } = data;
    this.logger.log(`site.inventoryItems.sourcingRules.table — inventoryItemId: ${inventoryItemId}`);
    return this.service.findForTable(inventoryItemId, headers.siteId, state);
  }

  // What adding the rules would do, without adding them
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.addPreview' })
  addPreview(
    @Payload() dto: AddSourcingRulesDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SourcingRulesChangePreviewDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.addPreview — inventoryItemId: ${dto.inventoryItemId}`);
    return this.service.findAddPreview(dto, headers.siteId);
  }

  // What changing one rule would do, without changing it
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.updatePreview' })
  updatePreview(
    @Payload() dto: UpdateSourcingRuleDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SourcingRulesChangePreviewDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.updatePreview — id: ${dto.id}`);
    return this.service.findUpdatePreview(dto, headers.siteId);
  }

  // What moving a supplier would do, without moving it
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.movePreview' })
  movePreview(
    @Payload() dto: MoveSourcingRuleDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SourcingRulesChangePreviewDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.movePreview — supplierId: ${dto.supplierId}`);
    return this.service.findMovePreview(dto, headers.siteId);
  }

  // Where a move from a day ends by default: the day before the item's order next changes
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.moveDefaults' })
  moveDefaults(
    @Payload() data: SourcingRuleMoveDefaultsQueryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SourcingRuleMoveDefaultsDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.moveDefaults — inventoryItemId: ${data.inventoryItemId}`);
    return this.service.findMoveDefaults(data.inventoryItemId, headers.siteId, data.on);
  }

  // Removes one rule
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.delete' })
  delete(@Payload() dto: DeleteSourcingRuleDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.delete — id: ${dto.id}`);
    return this.service.delete(dto, headers.siteId);
  }
}
