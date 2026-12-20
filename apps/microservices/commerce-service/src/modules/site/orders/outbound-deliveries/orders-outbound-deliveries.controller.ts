import type { OrderOutboundDeliveryDto } from '@domain/outbound-deliveries/dto/entity/order-outbound-delivery.dto';
import { FindOrderOutboundDeliveriesDto } from '@domain/outbound-deliveries/dto/request/find-order-outbound-deliveries.dto';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

@Controller()
export class OrdersOutboundDeliveriesController {
  private readonly logger = new Logger(OrdersOutboundDeliveriesController.name);

  constructor(private readonly deliveriesService: OutboundDeliveriesDomainService) {}

  // Returns every delivery the order goes or went out on, with the customer invoice each was billed on
  @MessagePattern({ cmd: 'site.orders.deliveries.list' })
  list(@Payload() dto: FindOrderOutboundDeliveriesDto): Promise<OrderOutboundDeliveryDto[]> {
    this.logger.log(`site.orders.deliveries.list — order: ${dto.orderId}`);
    return this.deliveriesService.findForOrder(dto.orderId);
  }
}
