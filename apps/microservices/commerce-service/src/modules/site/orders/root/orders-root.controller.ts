import type { OrderDetailDto, OrderDto } from '@domain/orders/dto/entity/order.dto';
import type { OrderCountsDto } from '@domain/orders/dto/entity/order-counts.dto';
import { ApplyCourierStatusDto } from '@domain/orders/dto/request/apply-courier-status.dto';
import { HoldOrderDto } from '@domain/orders/dto/request/hold-order.dto';
import { SetOrderPaymentStatusDto } from '@domain/orders/dto/request/set-order-payment-status.dto';
import { UndoOrderPackingDto } from '@domain/orders/dto/request/undo-order-packing.dto';
import { UndoOrderPickListDto } from '@domain/orders/dto/request/undo-order-pick-list.dto';
import { UpdateOrderChargesDto } from '@domain/orders/dto/request/update-order-charges.dto';
import { UpdateOrderShipmentStatusDto } from '@domain/orders/dto/request/update-order-shipment-status.dto';
import { UpdateOrderStatusDto } from '@domain/orders/dto/request/update-order-status.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import { OrdersStockService } from '../packing/services/orders-stock.service';
import { CreateOrderDto } from './dto/request/create-order.dto';
import { OrdersRootService } from './services/orders-root.service';

@Controller()
export class OrdersRootController {
  private readonly logger = new Logger(OrdersRootController.name);

  constructor(
    private readonly service: OrdersDomainService,
    private readonly stockService: OrdersStockService,
    private readonly rootService: OrdersRootService,
  ) {}

  // Opens an order staff take for a saved customer, with no items yet
  @MessagePattern({ cmd: 'site.orders.create' })
  async create(
    @Payload() dto: CreateOrderDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; orderNumber: string }>> {
    this.logger.log(`orders.create — type: ${dto.type}, party: ${dto.partyId}`);
    return this.rootService.create(dto, currencyCode);
  }

  @MessagePattern({ cmd: 'site.orders.updateStatus' })
  async updateStatus(
    @Payload() dto: UpdateOrderStatusDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OrderDto> {
    this.logger.log(`orders.updateStatus — id: ${dto.id}, status: ${dto.status}`);
    return this.stockService.updateStatus(dto.id, dto.status, dto.damagedPicks, currencyCode, dto.materialReturns);
  }

  @MessagePattern({ cmd: 'site.orders.updateShipmentStatus' })
  async updateShipmentStatus(
    @Payload() dto: UpdateOrderShipmentStatusDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OrderDto> {
    this.logger.log(`orders.updateShipmentStatus — id: ${dto.id}, shipmentStatus: ${dto.shipmentStatus}`);
    return this.stockService.updateShipmentStatus(
      dto.id,
      dto.shipmentStatus,
      dto.damagedPicks,
      currencyCode,
      dto.shippingLocationId,
      dto.materialReturns,
      dto.packageLocations,
    );
  }

  // Sets the delivery charge and discount of an order staff placed
  @MessagePattern({ cmd: 'site.orders.updateCharges' })
  async updateCharges(@Payload() dto: UpdateOrderChargesDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.updateCharges — id: ${dto.id}`);
    return this.service.updateCharges(dto);
  }

  // What the order's courier reports about its parcel, sent by core as each update arrives
  @MessagePattern({ cmd: 'site.orders.applyCourierStatus' })
  async applyCourierStatus(@Payload() dto: ApplyCourierStatusDto): Promise<{ applied: boolean }> {
    this.logger.log(`orders.applyCourierStatus — id: ${dto.id}, shipmentStatus: ${dto.shipmentStatus}`);
    return { applied: await this.stockService.applyCourierStatus(dto.id, dto.shipmentStatus) };
  }

  // Takes a packing order back to unfulfilled, deleting its packages and freeing the stock set aside for it
  @MessagePattern({ cmd: 'site.orders.undoPickList' })
  async undoPickList(
    @Payload() dto: UndoOrderPickListDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`orders.undoPickList — id: ${dto.id}, materialReturns: ${dto.materialReturns?.length ?? 0}`);
    return this.stockService.undoPickList(dto, currencyCode);
  }

  // Reopens packing of a packed order with no courier booked, its packed stock kept where it waits or moved
  @MessagePattern({ cmd: 'site.orders.undoPacking' })
  async undoPacking(@Payload() dto: UndoOrderPackingDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.undoPacking — id: ${dto.id}, stock: ${dto.stock}, location: ${dto.locationId ?? '-'}`);
    return this.stockService.undoPacking(dto);
  }

  @MessagePattern({ cmd: 'site.orders.hold' })
  async hold(@Payload() dto: HoldOrderDto): Promise<OrderDto> {
    this.logger.log(`orders.hold — id: ${dto.id}`);
    return this.service.hold(dto.id, dto.reason);
  }

  @MessagePattern({ cmd: 'site.orders.releaseHold' })
  async releaseHold(@Payload() data: { id: string }): Promise<OrderDto> {
    this.logger.log(`orders.releaseHold — id: ${data.id}`);
    return this.service.releaseHold(data.id);
  }

  // Sets where the order's money stands, as staff say
  @MessagePattern({ cmd: 'site.orders.setPaymentStatus' })
  async setPaymentStatus(@Payload() dto: SetOrderPaymentStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.setPaymentStatus — id: ${dto.id}, paymentStatus: ${dto.paymentStatus}`);
    return this.service.setPaymentStatus(dto.id, dto.paymentStatus);
  }

  @MessagePattern({ cmd: 'site.orders.findById' })
  async findById(@Payload() data: { id: string }): Promise<OrderDetailDto> {
    this.logger.log(`orders.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'site.orders.table' })
  async table(@Payload() state: TableState): Promise<{ result: OrderDto[]; count: number }> {
    this.logger.log('orders.table');
    return this.service.findForTable(state);
  }

  // Counts an order's items, for its Items tab
  @MessagePattern({ cmd: 'site.orders.findCounts' })
  async findCounts(@Payload() data: { id: string }): Promise<OrderCountsDto> {
    this.logger.log(`orders.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }
}
