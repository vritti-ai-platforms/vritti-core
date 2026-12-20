import { FindOutboundDeliveryShippingDto } from '@domain/outbound-deliveries/dto/request/find-outbound-delivery-shipping.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OutboundDeliveryShippingDto } from './dto/entity/outbound-delivery-shipping.dto';
import type { OutboundDeliveryShippingEstimatesDto } from './dto/entity/outbound-delivery-shipping-estimates.dto';
import { OutboundDeliveriesShippingService } from './services/outbound-deliveries-shipping.service';

@Controller()
export class OutboundDeliveriesShippingController {
  private readonly logger = new Logger(OutboundDeliveriesShippingController.name);

  constructor(private readonly service: OutboundDeliveriesShippingService) {}

  // Returns the couriers the delivery's site ships with, where they collect from, and the delivery's shipments so far
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipping.find' })
  async find(
    @Payload() dto: FindOutboundDeliveryShippingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveryShippingDto> {
    this.logger.log(`outboundDeliveries.shipping.find — id: ${dto.deliveryId}`);
    return this.service.find(dto, headers);
  }

  // Prices the delivery's sealed packages with each of the site's couriers
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipping.estimates' })
  async estimates(
    @Payload() dto: FindOutboundDeliveryShippingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveryShippingEstimatesDto> {
    this.logger.log(`outboundDeliveries.shipping.estimates — id: ${dto.deliveryId}`);
    return this.service.estimates(dto, headers);
  }
}
