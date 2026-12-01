import type { PurchaseOrderItemDto } from '@domain/purchase-order-items/dto/entity/purchase-order-item.dto';
import { AddPurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/add-purchase-order-item.dto';
import { UpdatePurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/update-purchase-order-item.dto';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLineRefDto } from '@domain/purchase-orders/dto/request/purchase-order-schedule-line-ref.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PurchaseOrderItemDefaultsDto } from '@/modules/site/purchase-orders/items/dto/entity/purchase-order-item-defaults.dto';
import type { PurchaseOrderItemWithDisplayDto } from '@/modules/site/purchase-orders/items/dto/entity/purchase-order-item-with-display.dto';
import { PurchaseOrderItemDefaultsQueryDto } from '@/modules/site/purchase-orders/items/dto/request/purchase-order-item-defaults-query.dto';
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
  addItem(@Payload() dto: AddPurchaseOrderItemDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.purchaseOrders.addItem — id: ${dto.purchaseOrderId}, item: ${dto.inventoryItemId}`);
    return this.service.addItem(dto);
  }

  // Updates a line of a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.updateItem' })
  updateItem(@Payload() dto: UpdatePurchaseOrderItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateItem — id: ${dto.purchaseOrderId}, item: ${dto.itemId}`);
    return this.service.updateItem(dto);
  }

  // Cancels what a schedule line of a PO past its draft still has open
  @MessagePattern({ cmd: 'po.purchaseOrders.items.scheduleLines.cancel' })
  cancelScheduleLine(@Payload() dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.items.scheduleLines.cancel — id: ${dto.id}, line: ${dto.scheduleLineId}`);
    return this.scheduleLinesService.cancel(dto);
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
  removeItem(@Payload() data: { id: string; itemId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.removeItem — id: ${data.id}, item: ${data.itemId}`);
    return this.service.removeItem(data.id, data.itemId);
  }

  // Takes a schedule line off a draft PO
  @MessagePattern({ cmd: 'po.purchaseOrders.items.scheduleLines.remove' })
  removeScheduleLine(@Payload() dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.items.scheduleLines.remove — id: ${dto.id}, line: ${dto.scheduleLineId}`);
    return this.scheduleLinesService.remove(dto);
  }
}
