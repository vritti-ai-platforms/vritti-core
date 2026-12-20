import type { OrderDetailDto, OrderDto, OrderTableRowDto } from '@domain/orders/dto/entity/order.dto';
import { HoldOrderDto } from '@domain/orders/dto/request/hold-order.dto';
import { SetOrderPaymentStatusDto } from '@domain/orders/dto/request/set-order-payment-status.dto';
import { UpdateOrderChargesDto } from '@domain/orders/dto/request/update-order-charges.dto';
import { UpdateOrderStatusDto } from '@domain/orders/dto/request/update-order-status.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { OrdersPaymentIntentsService } from '../payment-intents/services/orders-payment-intents.service';
import type { OrderTabCountsDto } from './dto/entity/order-tab-counts.dto';
import { CreateOrderDto } from './dto/request/create-order.dto';
import { OrdersRootService } from './services/orders-root.service';

@Controller()
export class OrdersRootController {
  private readonly logger = new Logger(OrdersRootController.name);

  constructor(
    private readonly service: OrdersDomainService,
    private readonly rootService: OrdersRootService,
    private readonly paymentIntentsService: OrdersPaymentIntentsService,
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

  // Cancels the order, calling off its deliveries that have not left, or takes back what its customer returns
  @MessagePattern({ cmd: 'site.orders.updateStatus' })
  async updateStatus(
    @Payload() dto: UpdateOrderStatusDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OrderDto> {
    this.logger.log(`orders.updateStatus — id: ${dto.id}, status: ${dto.status}`);
    return this.rootService.updateStatus(dto, currencyCode);
  }

  // Sets the delivery charge and discount of an order staff placed
  @MessagePattern({ cmd: 'site.orders.updateCharges' })
  async updateCharges(@Payload() dto: UpdateOrderChargesDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.updateCharges — id: ${dto.id}`);
    return this.service.updateCharges(dto);
  }

  @MessagePattern({ cmd: 'site.orders.hold' })
  async hold(@Payload() dto: HoldOrderDto): Promise<OrderDto> {
    this.logger.log(`orders.hold — id: ${dto.id}`);
    return this.rootService.hold(dto);
  }

  @MessagePattern({ cmd: 'site.orders.releaseHold' })
  async releaseHold(@Payload() data: { id: string }): Promise<OrderDto> {
    this.logger.log(`orders.releaseHold — id: ${data.id}`);
    return this.rootService.releaseHold(data.id);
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
  async table(@Payload() state: TableState): Promise<{ result: OrderTableRowDto[]; count: number }> {
    this.logger.log('orders.table');
    return this.service.findForTable(state);
  }

  // Counts an order's items, recorded payments and its checkout's gateway payments, one per tab
  @MessagePattern({ cmd: 'site.orders.findCounts' })
  async findCounts(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderTabCountsDto> {
    this.logger.log(`orders.findCounts — id: ${data.id}`);
    return this.paymentIntentsService.findCounts(data.id, headers);
  }
}
