import type { AddOrderItemsDto } from '@commerce/orders/dto/request/add-order-items.dto';
import type { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import type { HoldOrderDto } from '@commerce/orders/dto/request/hold-order.dto';
import type { OrderManualPaymentDto } from '@commerce/orders/dto/request/order-manual-payment.dto';
import type { SetOrderPaymentStatusDto } from '@commerce/orders/dto/request/set-order-payment-status.dto';
import type { UpdateOrderChargesDto } from '@commerce/orders/dto/request/update-order-charges.dto';
import type { UpdateOrderItemDto } from '@commerce/orders/dto/request/update-order-item.dto';
import type { UpdateOrderStatusDto } from '@commerce/orders/dto/request/update-order-status.dto';
import type { CreatedOrderItemResponseDto } from '@commerce/orders/dto/response/created-order-item-response.dto';
import type { CreatedOrderResponseDto } from '@commerce/orders/dto/response/created-order-response.dto';
import type { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import type {
  CreatedOrderManualPaymentResponseDto,
  OrderManualPaymentResponseDto,
} from '@commerce/orders/dto/response/order-manual-payment-response.dto';
import type { OrderOutboundDeliveryResponseDto } from '@commerce/orders/dto/response/order-outbound-delivery-response.dto';
import type {
  OrderPaymentRefundCheckResponseDto,
  OrderPaymentResponseDto,
} from '@commerce/orders/dto/response/order-payment-response.dto';
import type { OrderDetailResponseDto, OrderResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type {
  OrderTableResponseDto,
  OrderTableRowResponseDto,
} from '@commerce/orders/dto/response/order-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrdersGatewayService {
  private readonly logger = new Logger(OrdersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Opens an order staff take for a customer, with no items yet
  async create(dto: CreateOrderDto): Promise<CreateResponseDto<CreatedOrderResponseDto>> {
    this.logger.log(`site.orders.create — type: ${dto.type}, party: ${dto.partyId}`);
    return this.nats.send('commerce', 'site.orders.create', dto);
  }

  // Adds inventory items the site carries to an order staff placed, all of them or none
  async addItems(id: string, dto: AddOrderItemsDto): Promise<CreateResponseDto<CreatedOrderItemResponseDto[]>> {
    this.logger.log(`site.orders.items.add — id: ${id}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'site.orders.items.add', { id, ...dto });
  }

  // Records a payment staff took for the order outside any gateway, as recorded by the user
  async createManualPayment(
    id: string,
    dto: OrderManualPaymentDto,
    userId: string,
  ): Promise<CreateResponseDto<CreatedOrderManualPaymentResponseDto>> {
    this.logger.log(`site.orders.payments.create — id: ${id}, method: ${dto.method}`);
    return this.nats.send('commerce', 'site.orders.payments.create', { id, ...dto, createdBy: userId });
  }

  // Cancels the order, calling off its deliveries still at the site, or takes back what its customer returns
  async updateStatus(id: string, dto: UpdateOrderStatusDto): Promise<OrderResponseDto> {
    this.logger.log(`orders.updateStatus — id: ${id}, status: ${dto.status}`);
    return this.nats.send('commerce', 'site.orders.updateStatus', { id, ...dto });
  }

  // Sets the delivery charge and discount of an order staff placed
  async updateCharges(id: string, dto: UpdateOrderChargesDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.updateCharges — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.updateCharges', { id, ...dto });
  }

  // Changes the quantity, price and tax rate of one line of an order staff placed
  async updateItem(id: string, itemId: string, dto: UpdateOrderItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.items.update — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.orders.items.update', { id, itemId, ...dto });
  }

  // Changes a payment recorded against the order
  async updateManualPayment(id: string, paymentId: string, dto: OrderManualPaymentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.payments.update — id: ${id}, payment: ${paymentId}`);
    return this.nats.send('commerce', 'site.orders.payments.update', { id, paymentId, ...dto });
  }

  // Sets where the order's money stands, as staff say
  async setPaymentStatus(id: string, dto: SetOrderPaymentStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.setPaymentStatus — id: ${id}, paymentStatus: ${dto.paymentStatus}`);
    return this.nats.send('commerce', 'site.orders.setPaymentStatus', { id, ...dto });
  }

  // Pauses an order that has not been handed over
  async hold(id: string, dto: HoldOrderDto): Promise<OrderResponseDto> {
    this.logger.log(`orders.hold — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.hold', { id, ...dto });
  }

  // Lifts the hold on an order
  async releaseHold(id: string): Promise<OrderResponseDto> {
    this.logger.log(`orders.releaseHold — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.releaseHold', { id });
  }

  // Retries the refund of a payment of the order's checkout that no order uses, after the gateway refused it
  async refundPayment(id: string, paymentIntentId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.paymentIntents.refund — id: ${id}, payment: ${paymentIntentId}`);
    return this.nats.send('commerce', 'site.orders.paymentIntents.refund', { id, paymentIntentId });
  }

  // Asks the gateway where a pending refund stands and records what it says
  async checkRefund(id: string, paymentIntentId: string): Promise<OrderPaymentRefundCheckResponseDto> {
    this.logger.log(`site.orders.paymentIntents.checkRefund — id: ${id}, payment: ${paymentIntentId}`);
    return this.nats.send('commerce', 'site.orders.paymentIntents.checkRefund', { id, paymentIntentId });
  }

  // Finds an order by ID with full detail
  async findById(id: string): Promise<OrderDetailResponseDto> {
    this.logger.log(`orders.findById — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.findById', { id });
  }

  // Returns paginated, filtered, and sorted orders for the data table
  async findForTable(userId: string): Promise<OrderTableResponseDto> {
    this.logger.log('site.orders.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-orders');

    const { result, count } = await this.nats.send<{ result: OrderTableRowResponseDto[]; count: number }>(
      'commerce',
      'site.orders.table',
      state,
    );

    return { result, count, state, activeViewId };
  }

  // Counts an order's items, its checkout's payments and the payments staff recorded, for its tabs
  async findCounts(id: string): Promise<OrderCountsResponseDto> {
    this.logger.log(`site.orders.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.findCounts', { id });
  }

  // Lists the deliveries the order left in, with the customer invoice each was billed on
  async listDeliveries(orderId: string): Promise<OrderOutboundDeliveryResponseDto[]> {
    this.logger.log(`site.orders.deliveries.list — order: ${orderId}`);
    return this.nats.send('commerce', 'site.orders.deliveries.list', { orderId });
  }

  // Lists the payments of the order's checkout, each marked whether the order uses it and whether staff may refund it
  async listPayments(id: string): Promise<OrderPaymentResponseDto[]> {
    this.logger.log(`site.orders.paymentIntents.list — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.paymentIntents.list', { id });
  }

  // Lists the payments staff recorded against the order by hand, latest first
  async listManualPayments(id: string): Promise<OrderManualPaymentResponseDto[]> {
    this.logger.log(`site.orders.payments.findAll — id: ${id}`);
    return this.nats.send('commerce', 'site.orders.payments.findAll', { id });
  }

  // Removes one line of an order staff placed
  async removeItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.items.remove — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.orders.items.remove', { id, itemId });
  }

  // Deletes a payment recorded against the order
  async deleteManualPayment(id: string, paymentId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.payments.delete — id: ${id}, payment: ${paymentId}`);
    return this.nats.send('commerce', 'site.orders.payments.delete', { id, paymentId });
  }
}
