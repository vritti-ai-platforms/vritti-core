import type { PurchaseOrderItemDto } from '@domain/purchase-order-items/dto/entity/purchase-order-item.dto';
import { SetPurchaseOrderItemControlsDto } from '@domain/purchase-order-items/dto/request/set-purchase-order-item-controls.dto';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLineRefDto } from '@domain/purchase-orders/dto/request/purchase-order-schedule-line-ref.dto';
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
import type { PurchaseOrderScheduleLineDto } from '@/modules/site/purchase-orders/schedule-lines/dto/entity/purchase-order-schedule-line.dto';
import { PurchaseOrdersScheduleLinesService } from '@/modules/site/purchase-orders/schedule-lines/services/purchase-orders-schedule-lines.service';

@Controller()
export class PoPurchaseOrdersItemsController {
  private readonly logger = new Logger(PoPurchaseOrdersItemsController.name);

  constructor(
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly service: PurchaseOrdersItemsService,
    private readonly scheduleLinesService: PurchaseOrdersScheduleLinesService,
  ) {}

  // Adds a line to a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.addItem' })
  addItem(
    @Payload() dto: AddPurchaseOrderLineDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.purchaseOrders.addItem — id: ${dto.purchaseOrderId}, item: ${dto.inventoryItemId}`);
    return this.service.addItem(dto, headers);
  }

  // Updates a line of a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.updateItem' })
  updateItem(
    @Payload() dto: UpdatePurchaseOrderLineDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateItem — id: ${dto.purchaseOrderId}, item: ${dto.itemId}`);
    return this.service.updateItem(dto, headers);
  }

  // Cancels what a schedule line of a PO past its draft still has open
  @MessagePattern({ cmd: 'po.purchaseOrders.items.scheduleLines.cancel' })
  cancelScheduleLine(@Payload() dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.items.scheduleLines.cancel — id: ${dto.id}, line: ${dto.scheduleLineId}`);
    return this.scheduleLinesService.cancel(dto);
  }

  // Changes how a line of a purchase order is delivered and invoiced
  @MessagePattern({ cmd: 'po.purchaseOrders.setItemControls' })
  setItemControls(@Payload() dto: SetPurchaseOrderItemControlsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.setItemControls — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.setControls(dto);
  }

  // Returns one page of a purchase order's lines
  @MessagePattern({ cmd: 'po.purchaseOrders.itemsTable' })
  itemsTable(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: PurchaseOrderItemWithDisplayDto[]; count: number }> {
    this.logger.log(`po.purchaseOrders.itemsTable — id: ${data.id}`);
    const { id, ...state } = data;
    return this.service.findForTable(id, state);
  }

  // Returns what the supplying site of ours values a transfer's goods at, or that the purchase order's own prices stand
  @MessagePattern({ cmd: 'po.purchaseOrders.supplyCost' })
  supplyCost(@Payload() dto: PurchaseOrderSupplyCostQueryDto): Promise<PurchaseOrderSupplyCostDto> {
    this.logger.log(`po.purchaseOrders.supplyCost — id: ${dto.id}`);
    return this.service.findSupplyCost(dto, { readsCost: true });
  }

  // Returns what each listed purchase order to one of our sites comes to
  @MessagePattern({ cmd: 'po.purchaseOrders.supplyTotals' })
  supplyTotals(@Payload() dto: PurchaseOrderSupplyTotalsQueryDto): Promise<PurchaseOrderSupplyTotalDto[]> {
    this.logger.log(`po.purchaseOrders.supplyTotals — ${dto.orders.length} orders`);
    return this.service.findSupplyTotals(dto, { readsCost: true });
  }

  // What a new line of an item starts with on a purchase order: the supplier's unit, price, scheme and delivery
  @MessagePattern({ cmd: 'po.purchaseOrders.itemDefaults' })
  itemDefaults(@Payload() query: PurchaseOrderItemDefaultsQueryDto): Promise<PurchaseOrderItemDefaultsDto> {
    this.logger.log(`po.purchaseOrders.itemDefaults — id: ${query.id}, item: ${query.inventoryItemId}`);
    return this.service.findItemDefaults(query);
  }

  // Returns every line of a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.items' })
  items(@Payload() data: { id: string }): Promise<PurchaseOrderItemDto[]> {
    this.logger.log(`po.purchaseOrders.items — id: ${data.id}`);
    return this.itemsService.findByPurchaseOrderId(data.id);
  }

  // Returns the inventory items ordered on a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.itemIds' })
  itemIds(@Payload() data: { id: string }): Promise<string[]> {
    this.logger.log(`po.purchaseOrders.itemIds — id: ${data.id}`);
    return this.itemsService.findInventoryItemIds(data.id);
  }

  // Returns the schedule lines of a PO line with their purchases and fill
  @MessagePattern({ cmd: 'po.purchaseOrders.items.scheduleLines' })
  findScheduleLines(@Payload() data: { id: string; itemId: string }): Promise<PurchaseOrderScheduleLineDto[]> {
    this.logger.log(`po.purchaseOrders.items.scheduleLines — id: ${data.id}, item: ${data.itemId}`);
    return this.scheduleLinesService.findForLine(data.id, data.itemId);
  }

  // Removes a line from a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.removeItem' })
  removeItem(
    @Payload() dto: RemovePurchaseOrderLineDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.removeItem — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.removeItem(dto, headers);
  }

  // Takes a schedule line off a draft PO
  @MessagePattern({ cmd: 'po.purchaseOrders.items.scheduleLines.remove' })
  removeScheduleLine(@Payload() dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.items.scheduleLines.remove — id: ${dto.id}, line: ${dto.scheduleLineId}`);
    return this.scheduleLinesService.remove(dto);
  }
}
