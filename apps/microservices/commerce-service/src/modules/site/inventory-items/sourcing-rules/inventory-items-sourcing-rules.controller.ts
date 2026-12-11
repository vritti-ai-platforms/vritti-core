import type { ItemSourcingRuleTableRowDto } from '@domain/supplier-items/dto/entity/sourcing-rule.dto';
import type { SourcingRulesAddPreviewDto } from '@domain/supplier-items/dto/entity/sourcing-rules-add-preview.dto';
import { AddSourcingRulesDto } from '@domain/supplier-items/dto/request/add-sourcing-rules.dto';
import { DeleteSourcingRulesDto } from '@domain/supplier-items/dto/request/delete-sourcing-rules.dto';
import { UpdateSourcingRulesDto } from '@domain/supplier-items/dto/request/update-sourcing-rules.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { InventoryItemsSourcingRulesService } from './services/inventory-items-sourcing-rules.service';

// The site's sourcing rules for one of its items: which suppliers it may, should or must not buy the item from
@Controller()
export class InventoryItemsSourcingRulesController {
  private readonly logger = new Logger(InventoryItemsSourcingRulesController.name);

  constructor(private readonly service: InventoryItemsSourcingRulesService) {}

  // Adds the item's sourcing rules at the site for the given suppliers
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.create' })
  create(@Payload() dto: AddSourcingRulesDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.create — inventoryItemId: ${dto.inventoryItemId}`);
    return this.service.create(dto, headers.siteId);
  }

  // Changes the rule or validity of the item's sourcing rules at the site
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.update' })
  update(@Payload() dto: UpdateSourcingRulesDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.update — rules: ${dto.ids.length}`);
    return this.service.update(dto, headers.siteId);
  }

  // Returns one page of the item's sourcing rules at the site
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.table' })
  table(
    @Payload() data: { inventoryItemId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: ItemSourcingRuleTableRowDto[]; count: number }> {
    const { inventoryItemId, ...state } = data;
    this.logger.log(`site.inventoryItems.sourcingRules.table — inventoryItemId: ${inventoryItemId}`);
    return this.service.findForTable(inventoryItemId, headers.siteId, state);
  }

  // What adding the item's sourcing rules at the site would do, without adding them
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.addPreview' })
  addPreview(
    @Payload() dto: AddSourcingRulesDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SourcingRulesAddPreviewDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.addPreview — inventoryItemId: ${dto.inventoryItemId}`);
    return this.service.findAddPreview(dto, headers.siteId);
  }

  // Removes the item's sourcing rules at the site
  @MessagePattern({ cmd: 'site.inventoryItems.sourcingRules.delete' })
  delete(@Payload() dto: DeleteSourcingRulesDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.delete — rules: ${dto.ids.length}`);
    return this.service.delete(dto, headers.siteId);
  }
}
