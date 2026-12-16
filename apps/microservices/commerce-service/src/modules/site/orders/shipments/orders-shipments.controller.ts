import { CancelOrderShipmentDto } from '@domain/orders/dto/request/cancel-order-shipment.dto';
import {
  CREATE_ORDER_SHIPMENT_DTOS,
  type CreateProviderOrderShipmentDto,
} from '@domain/orders/dto/request/create-provider-order-shipment.dto';
import { FindOrderShipmentDto } from '@domain/orders/dto/request/find-order-shipment.dto';
import { FindOrdersLabelsDto } from '@domain/orders/dto/request/find-orders-labels.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DiscriminatedPayload } from '@vritti/api-sdk/nats';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OrderShipmentDto } from '../shipping/dto/entity/order-shipment.dto';
import type { OrderShipmentLabelsDto } from './dto/entity/order-shipment-labels.dto';
import type { OrderShipmentTrackingDto } from './dto/entity/order-shipment-tracking.dto';
import type { OrdersLabelsDto } from './dto/entity/orders-labels.dto';
import { OrdersShipmentsService } from './services/orders-shipments.service';

@Controller()
export class OrdersShipmentsController {
  private readonly logger = new Logger(OrdersShipmentsController.name);

  constructor(private readonly service: OrdersShipmentsService) {}

  // Books the order's sealed packages with one of the site's couriers, its fields checked against that courier's DTO
  @MessagePattern({ cmd: 'site.orders.shipments.create' })
  async create(
    @DiscriminatedPayload('provider', CREATE_ORDER_SHIPMENT_DTOS) dto: CreateProviderOrderShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderShipmentDto> {
    this.logger.log(`orders.shipments.create — id: ${dto.orderId}, provider: ${dto.provider}`);
    return this.service.create(dto, headers);
  }

  // Cancels the order's parcel at its courier, while the courier has not picked it up
  @MessagePattern({ cmd: 'site.orders.shipments.cancel' })
  async cancel(
    @Payload() dto: CancelOrderShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderShipmentDto> {
    this.logger.log(`orders.shipments.cancel — id: ${dto.orderId}, shipment: ${dto.shipmentId}`);
    return this.service.cancel(dto, headers);
  }

  // Asks the courier where each package of the order's shipment stands
  @MessagePattern({ cmd: 'site.orders.shipments.track' })
  async track(
    @Payload() dto: FindOrderShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderShipmentTrackingDto> {
    this.logger.log(`orders.shipments.track — id: ${dto.orderId}, shipment: ${dto.shipmentId}`);
    return this.service.track(dto, headers);
  }

  // Returns the link to each package's printable label of the order's shipment
  @MessagePattern({ cmd: 'site.orders.shipments.labels' })
  async labels(
    @Payload() dto: FindOrderShipmentDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrderShipmentLabelsDto> {
    this.logger.log(`orders.shipments.labels — id: ${dto.orderId}, shipment: ${dto.shipmentId}`);
    return this.service.labels(dto, headers);
  }

  // Returns the label links of each order's booked shipment, or why an order has none
  @MessagePattern({ cmd: 'site.orders.shipments.labelsForOrders' })
  async labelsForOrders(
    @Payload() dto: FindOrdersLabelsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<OrdersLabelsDto> {
    this.logger.log(`orders.shipments.labelsForOrders — ${dto.orderIds.length} orders`);
    return this.service.labelsForOrders(dto, headers);
  }
}
