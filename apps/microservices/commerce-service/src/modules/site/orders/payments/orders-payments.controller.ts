import type { OrderManualPaymentDto } from '@domain/order-manual-payments/dto/entity/order-manual-payment.dto';
import { CreateOrderManualPaymentDto } from '@domain/order-manual-payments/dto/request/create-order-manual-payment.dto';
import { DeleteOrderManualPaymentDto } from '@domain/order-manual-payments/dto/request/delete-order-manual-payment.dto';
import { UpdateOrderManualPaymentDto } from '@domain/order-manual-payments/dto/request/update-order-manual-payment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrdersPaymentsService } from './services/orders-payments.service';

@Controller()
export class OrdersPaymentsController {
  private readonly logger = new Logger(OrdersPaymentsController.name);

  constructor(private readonly service: OrdersPaymentsService) {}

  // Records a payment staff took for the order outside any gateway
  @MessagePattern({ cmd: 'site.orders.payments.create' })
  async create(@Payload() dto: CreateOrderManualPaymentDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`orders.payments.create — id: ${dto.id}, method: ${dto.method}`);
    return this.service.create(dto);
  }

  // Changes a payment recorded against the order
  @MessagePattern({ cmd: 'site.orders.payments.update' })
  async update(@Payload() dto: UpdateOrderManualPaymentDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.payments.update — id: ${dto.id}, payment: ${dto.paymentId}`);
    return this.service.update(dto);
  }

  // Lists the payments recorded against the order, latest first
  @MessagePattern({ cmd: 'site.orders.payments.findAll' })
  async findAll(@Payload() data: { id: string }): Promise<OrderManualPaymentDto[]> {
    this.logger.log(`orders.payments.findAll — id: ${data.id}`);
    return this.service.findAll(data.id);
  }

  // Deletes a payment recorded against the order
  @MessagePattern({ cmd: 'site.orders.payments.delete' })
  async delete(@Payload() dto: DeleteOrderManualPaymentDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.payments.delete — id: ${dto.id}, payment: ${dto.paymentId}`);
    return this.service.delete(dto);
  }
}
