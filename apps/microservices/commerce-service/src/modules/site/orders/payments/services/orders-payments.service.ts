import type { OrderManualPaymentDto } from '@domain/order-manual-payments/dto/entity/order-manual-payment.dto';
import type { CreateOrderManualPaymentDto } from '@domain/order-manual-payments/dto/request/create-order-manual-payment.dto';
import type { DeleteOrderManualPaymentDto } from '@domain/order-manual-payments/dto/request/delete-order-manual-payment.dto';
import type { UpdateOrderManualPaymentDto } from '@domain/order-manual-payments/dto/request/update-order-manual-payment.dto';
import {
  type ManualPaymentOrder,
  OrderManualPaymentsDomainService,
} from '@domain/order-manual-payments/services/order-manual-payments.service';
import { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

// The payments staff record against an order by hand: each is checked against the order read at the site in context
@Injectable()
export class OrdersPaymentsService {
  constructor(
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly paymentsService: OrderManualPaymentsDomainService,
  ) {}

  // Records a payment staff took for the order outside any gateway
  async create(dto: CreateOrderManualPaymentDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.paymentsService.create(await this.requireOrder(dto.id), dto);
  }

  // Changes a payment recorded against the order
  async update(dto: UpdateOrderManualPaymentDto): Promise<SuccessResponseDto> {
    return this.paymentsService.update(await this.requireOrder(dto.id), dto);
  }

  // Lists the payments recorded against the order, latest first
  async findAll(id: string): Promise<OrderManualPaymentDto[]> {
    const order = await this.requireOrder(id);
    return this.paymentsService.findAllByOrderId(order.id);
  }

  // Deletes a payment recorded against the order
  async delete(dto: DeleteOrderManualPaymentDto): Promise<SuccessResponseDto> {
    return this.paymentsService.delete(await this.requireOrder(dto.id), dto);
  }

  private async requireOrder(id: string): Promise<ManualPaymentOrder> {
    const order = await this.ordersRepository.findById(id);
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }
}
