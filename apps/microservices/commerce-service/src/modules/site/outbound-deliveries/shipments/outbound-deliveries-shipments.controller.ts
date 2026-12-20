import { CancelOutboundDeliveryShipmentDto } from '@domain/outbound-deliveries/dto/request/cancel-outbound-delivery-shipment.dto';
import {
  CREATE_OUTBOUND_DELIVERY_SHIPMENT_DTOS,
  type CreateProviderShipmentDto,
} from '@domain/outbound-deliveries/dto/request/create-provider-outbound-delivery-shipment.dto';
import { FindOutboundDeliveriesLabelsDto } from '@domain/outbound-deliveries/dto/request/find-outbound-deliveries-labels.dto';
import { FindOutboundDeliveryShipmentDto } from '@domain/outbound-deliveries/dto/request/find-outbound-delivery-shipment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DiscriminatedPayload } from '@vritti/api-sdk/nats';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OutboundDeliveryShipmentDto } from '../shipping/dto/entity/outbound-delivery-shipment.dto';
import type { OutboundDeliveriesLabelsDto } from './dto/entity/outbound-deliveries-labels.dto';
import type { OutboundDeliveryShipmentLabelsDto } from './dto/entity/outbound-delivery-shipment-labels.dto';
import type { OutboundDeliveryShipmentTrackingDto } from './dto/entity/outbound-delivery-shipment-tracking.dto';
import { OutboundDeliveriesShipmentsService } from './services/outbound-deliveries-shipments.service';

@Controller()
export class OutboundDeliveriesShipmentsController {
  private readonly logger = new Logger(OutboundDeliveriesShipmentsController.name);

  constructor(private readonly service: OutboundDeliveriesShipmentsService) {}

  // Books the delivery's sealed packages with one of the site's couriers, its fields checked against that courier's DTO
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipments.create' })
  async create(
    @DiscriminatedPayload('provider', CREATE_OUTBOUND_DELIVERY_SHIPMENT_DTOS) dto: CreateProviderShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveryShipmentDto> {
    this.logger.log(`outboundDeliveries.shipments.create — id: ${dto.deliveryId}, provider: ${dto.provider}`);
    return this.service.create(dto, headers);
  }

  // Cancels the delivery's parcel at its courier, while the courier has not picked it up
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipments.cancel' })
  async cancel(
    @Payload() dto: CancelOutboundDeliveryShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveryShipmentDto> {
    this.logger.log(`outboundDeliveries.shipments.cancel — id: ${dto.deliveryId}, shipment: ${dto.shipmentId}`);
    return this.service.cancel(dto, headers);
  }

  // Asks the courier where each package of the delivery's shipment stands
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipments.track' })
  async track(
    @Payload() dto: FindOutboundDeliveryShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveryShipmentTrackingDto> {
    this.logger.log(`outboundDeliveries.shipments.track — id: ${dto.deliveryId}, shipment: ${dto.shipmentId}`);
    return this.service.track(dto, headers);
  }

  // Returns the link to each package's printable label of the delivery's shipment
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipments.labels' })
  async labels(
    @Payload() dto: FindOutboundDeliveryShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveryShipmentLabelsDto> {
    this.logger.log(`outboundDeliveries.shipments.labels — id: ${dto.deliveryId}, shipment: ${dto.shipmentId}`);
    return this.service.labels(dto, headers);
  }

  // Returns the label links of each delivery's booked shipment, or why one has none
  @MessagePattern({ cmd: 'site.outboundDeliveries.shipments.labelsForDeliveries' })
  async labelsForDeliveries(
    @Payload() dto: FindOutboundDeliveriesLabelsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OutboundDeliveriesLabelsDto> {
    this.logger.log(`outboundDeliveries.shipments.labelsForDeliveries — ${dto.deliveryIds.length} deliveries`);
    return this.service.labelsForDeliveries(dto, headers);
  }
}
