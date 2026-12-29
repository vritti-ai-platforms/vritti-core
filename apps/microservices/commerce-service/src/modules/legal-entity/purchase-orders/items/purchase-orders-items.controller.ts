import type { PurchaseOrderItemDto } from '@domain/purchase-order-items/dto/entity/purchase-order-item.dto';
import { SetPurchaseOrderItemControlsDto } from '@domain/purchase-order-items/dto/request/set-purchase-order-item-controls.dto';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type {
  PurchaseOrderSupplyCostDto,
  PurchaseOrderSupplyTotalDto,
} from '@/modules/site/internal-supply/dto/entity/purchase-order-supply-cost.dto';
import type { PurchaseOrderItemDefaultsDto } from '@/modules/site/purchase-orders/items/dto/entity/purchase-order-item-defaults.dto';
import type { PurchaseOrderItemWithDisplayDto } from '@/modules/site/purchase-orders/items/dto/entity/purchase-order-item-with-display.dto';
import { PurchaseOrderItemDefaultsQueryDto } from '@/modules/site/purchase-orders/items/dto/request/purchase-order-item-defaults-query.dto';
import {
  AddPurchaseOrderLineDto,
  RemovePurchaseOrderLineDto,
  UpdatePurchaseOrderLineDto,
} from '@/modules/site/purchase-orders/items/dto/request/purchase-order-line-writes.dto';
import { PurchaseOrderSupplyCostQueryDto } from '@/modules/site/purchase-orders/items/dto/request/purchase-order-supply-cost-query.dto';
import { PurchaseOrderSupplyTotalsQueryDto } from '@/modules/site/purchase-orders/items/dto/request/purchase-order-supply-totals-query.dto';
import { PurchaseOrdersItemsService } from '@/modules/site/purchase-orders/items/services/purchase-orders-items.service';

@Controller()
export class LePurchaseOrdersItemsController {
  private readonly logger = new Logger(LePurchaseOrdersItemsController.name);

  constructor(
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly service: PurchaseOrdersItemsService,
  ) {}

  // Adds a line to a purchase order
  @MessagePattern({ cmd: 'le.purchaseOrders.addItem' })
  addItem(
    @Payload() dto: AddPurchaseOrderLineDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`le.purchaseOrders.addItem — id: ${dto.purchaseOrderId}, item: ${dto.inventoryItemId}`);
    return this.service.addItem(dto, headers);
  }

  // Updates a line of a purchase order
  @MessagePattern({ cmd: 'le.purchaseOrders.updateItem' })
  updateItem(
    @Payload() dto: UpdatePurchaseOrderLineDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.updateItem — id: ${dto.purchaseOrderId}, item: ${dto.itemId}`);
    return this.service.updateItem(dto, headers);
  }

  // Changes how a line of a purchase order is delivered and invoiced
  @MessagePattern({ cmd: 'le.purchaseOrders.setItemControls' })
  setItemControls(@Payload() dto: SetPurchaseOrderItemControlsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.setItemControls — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.setControls(dto);
  }

  // Returns one page of a purchase order's lines
  @MessagePattern({ cmd: 'le.purchaseOrders.itemsTable' })
  itemsTable(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: PurchaseOrderItemWithDisplayDto[]; count: number }> {
    this.logger.log(`le.purchaseOrders.itemsTable — id: ${data.id}`);
    const { id, ...state } = data;
    return this.service.findForTable(id, state);
  }

  // Returns what the supplying site of ours values a transfer's goods at, or that the purchase order's own prices stand
  @MessagePattern({ cmd: 'le.purchaseOrders.supplyCost' })
  supplyCost(@Payload() dto: PurchaseOrderSupplyCostQueryDto): Promise<PurchaseOrderSupplyCostDto> {
    this.logger.log(`le.purchaseOrders.supplyCost — id: ${dto.id}`);
    return this.service.findSupplyCost(dto, { readsCost: true });
  }

  // Returns what each listed purchase order to one of our sites comes to
  @MessagePattern({ cmd: 'le.purchaseOrders.supplyTotals' })
  supplyTotals(@Payload() dto: PurchaseOrderSupplyTotalsQueryDto): Promise<PurchaseOrderSupplyTotalDto[]> {
    this.logger.log(`le.purchaseOrders.supplyTotals — ${dto.orders.length} orders`);
    return this.service.findSupplyTotals(dto, { readsCost: true });
  }

  // What a new line of an item starts with on a purchase order: the supplier's unit, price, scheme and delivery
  @MessagePattern({ cmd: 'le.purchaseOrders.itemDefaults' })
  itemDefaults(@Payload() query: PurchaseOrderItemDefaultsQueryDto): Promise<PurchaseOrderItemDefaultsDto> {
    this.logger.log(`le.purchaseOrders.itemDefaults — id: ${query.id}, item: ${query.inventoryItemId}`);
    return this.service.findItemDefaults(query);
  }

  // Returns every line of a purchase order
  @MessagePattern({ cmd: 'le.purchaseOrders.items' })
  items(@Payload() data: { id: string }): Promise<PurchaseOrderItemDto[]> {
    this.logger.log(`le.purchaseOrders.items — id: ${data.id}`);
    return this.itemsService.findByPurchaseOrderId(data.id);
  }

  // Returns the inventory items ordered on a purchase order
  @MessagePattern({ cmd: 'le.purchaseOrders.itemIds' })
  itemIds(@Payload() data: { id: string }): Promise<string[]> {
    this.logger.log(`le.purchaseOrders.itemIds — id: ${data.id}`);
    return this.itemsService.findInventoryItemIds(data.id);
  }

  // Removes a line from a purchase order
  @MessagePattern({ cmd: 'le.purchaseOrders.removeItem' })
  removeItem(
    @Payload() dto: RemovePurchaseOrderLineDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.removeItem — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.removeItem(dto, headers);
  }
}
