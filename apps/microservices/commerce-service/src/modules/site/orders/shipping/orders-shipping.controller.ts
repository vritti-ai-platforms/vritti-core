import { FindOrderShippingDto } from '@domain/orders/dto/request/find-order-shipping.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OrderShippingDto } from './dto/entity/order-shipping.dto';
import type { OrderShippingEstimatesDto } from './dto/entity/order-shipping-estimates.dto';
import { OrdersShippingService } from './services/orders-shipping.service';

@Controller()
export class OrdersShippingController {
  private readonly logger = new Logger(OrdersShippingController.name);

  constructor(private readonly service: OrdersShippingService) {}

  // Returns the couriers the order's site ships with, where they collect from, and the order's shipments so far
  @MessagePattern({ cmd: 'site.orders.shipping.find' })
  async find(@Payload() dto: FindOrderShippingDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<OrderShippingDto> {
    this.logger.log(`orders.shipping.find — id: ${dto.orderId}`);
    return this.service.find(dto, headers);
  }

  // Prices the order's sealed packages with each of the site's couriers
  @MessagePattern({ cmd: 'site.orders.shipping.estimates' })
  async estimates(
    @Payload() dto: FindOrderShippingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderShippingEstimatesDto> {
    this.logger.log(`orders.shipping.estimates — id: ${dto.orderId}`);
    return this.service.estimates(dto, headers);
  }
}
