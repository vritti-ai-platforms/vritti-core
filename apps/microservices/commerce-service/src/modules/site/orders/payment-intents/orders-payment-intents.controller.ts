import { OrderPaymentIntentDto } from '@domain/orders/dto/request/order-payment-intent.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OrderPaymentDto, OrderPaymentRefundCheckDto } from './dto/entity/order-payment.dto';
import { OrdersPaymentIntentsService } from './services/orders-payment-intents.service';

@Controller()
export class OrdersPaymentIntentsController {
  private readonly logger = new Logger(OrdersPaymentIntentsController.name);

  constructor(private readonly service: OrdersPaymentIntentsService) {}

  // Retries the refund of a payment of the order's checkout that the gateway refused
  @MessagePattern({ cmd: 'site.orders.paymentIntents.refund' })
  async refund(
    @Payload() dto: OrderPaymentIntentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`orders.paymentIntents.refund — id: ${dto.id}, payment: ${dto.paymentIntentId}`);
    return this.service.refund(dto, headers);
  }

  // Asks the gateway where a pending refund of one of the order's payments stands
  @MessagePattern({ cmd: 'site.orders.paymentIntents.checkRefund' })
  async checkRefund(
    @Payload() dto: OrderPaymentIntentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderPaymentRefundCheckDto> {
    this.logger.log(`orders.paymentIntents.checkRefund — id: ${dto.id}, payment: ${dto.paymentIntentId}`);
    return this.service.checkRefund(dto, headers);
  }

  // Lists the gateway payments of the order's checkout
  @MessagePattern({ cmd: 'site.orders.paymentIntents.list' })
  async list(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<OrderPaymentDto[]> {
    this.logger.log(`orders.paymentIntents.list — id: ${data.id}`);
    return this.service.list(data.id, headers);
  }
}
