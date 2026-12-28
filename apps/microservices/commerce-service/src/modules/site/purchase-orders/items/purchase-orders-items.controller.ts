import type { PurchaseOrderItemDto } from '@domain/purchase-order-items/dto/entity/purchase-order-item.dto';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type {
  PurchaseOrderSupplyCostDto,
  PurchaseOrderSupplyTotalDto,
} from '@/modules/site/internal-supply/dto/entity/purchase-order-supply-cost.dto';
import type { PurchaseOrderItemWithDisplayDto } from './dto/entity/purchase-order-item-with-display.dto';
import { PurchaseOrderSupplyCostQueryDto } from './dto/request/purchase-order-supply-cost-query.dto';
import { PurchaseOrderSupplyTotalsQueryDto } from './dto/request/purchase-order-supply-totals-query.dto';
import { PurchaseOrdersItemsService } from './services/purchase-orders-items.service';

@Controller()
export class PurchaseOrdersItemsController {
  private readonly logger = new Logger(PurchaseOrdersItemsController.name);

  constructor(
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly service: PurchaseOrdersItemsService,
  ) {}

  // Returns one page of a purchase order's lines
  @MessagePattern({ cmd: 'site.purchaseOrders.itemsTable' })
  itemsTable(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: PurchaseOrderItemWithDisplayDto[]; count: number }> {
    this.logger.log(`site.purchaseOrders.itemsTable — id: ${data.id}`);
    const { id, ...state } = data;
    return this.service.findForTable(id, state);
  }

  // Returns that a transfer's cost is not shown to a site, or that the purchase order's own prices stand
  @MessagePattern({ cmd: 'site.purchaseOrders.supplyCost' })
  supplyCost(@Payload() dto: PurchaseOrderSupplyCostQueryDto): Promise<PurchaseOrderSupplyCostDto> {
    this.logger.log(`site.purchaseOrders.supplyCost — id: ${dto.id}`);
    return this.service.findSupplyCost(dto, { readsCost: false });
  }

  // Returns that each listed purchase order to one of our sites has no invoice, or that its own prices stand
  @MessagePattern({ cmd: 'site.purchaseOrders.supplyTotals' })
  supplyTotals(@Payload() dto: PurchaseOrderSupplyTotalsQueryDto): Promise<PurchaseOrderSupplyTotalDto[]> {
    this.logger.log(`site.purchaseOrders.supplyTotals — ${dto.orders.length} orders`);
    return this.service.findSupplyTotals(dto, { readsCost: false });
  }

  // Returns every line of a purchase order
  @MessagePattern({ cmd: 'site.purchaseOrders.items' })
  items(@Payload() data: { id: string }): Promise<PurchaseOrderItemDto[]> {
    this.logger.log(`site.purchaseOrders.items — id: ${data.id}`);
    return this.itemsService.findByPurchaseOrderId(data.id);
  }

  // Returns the inventory items ordered on a purchase order
  @MessagePattern({ cmd: 'site.purchaseOrders.itemIds' })
  itemIds(@Payload() data: { id: string }): Promise<string[]> {
    this.logger.log(`site.purchaseOrders.itemIds — id: ${data.id}`);
    return this.itemsService.findInventoryItemIds(data.id);
  }
}
