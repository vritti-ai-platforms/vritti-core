import type { OrderDeliveryDto } from '@domain/order-deliveries/dto/entity/order-delivery.dto';
import { FindOrderDeliveriesDto } from '@domain/order-deliveries/dto/request/find-order-deliveries.dto';
import { ReverseOrderDeliveryDto } from '@domain/order-deliveries/dto/request/reverse-order-delivery.dto';
import { OrderDeliveriesDomainService } from '@domain/order-deliveries/services/order-deliveries.service';
import { FindOrderTransportDocumentDto } from '@domain/orders/dto/request/find-order-transport-document.dto';
import { SetOrderTransportDocumentDto } from '@domain/orders/dto/request/set-order-transport-document.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OrderTransportDocumentDto } from '@/modules/site/internal-supply/dto/order-transport-document.dto';
import { DeliveryReversalsService } from '@/modules/site/internal-supply/services/delivery-reversals.service';
import { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';

@Controller()
export class OrdersDeliveriesController {
  private readonly logger = new Logger(OrdersDeliveriesController.name);

  constructor(
    private readonly deliveriesService: OrderDeliveriesDomainService,
    private readonly reversalsService: DeliveryReversalsService,
    private readonly transportDocumentsService: TransportDocumentsService,
  ) {}

  // Records the transport document a B2B order's next delivery travels with
  @MessagePattern({ cmd: 'site.orders.transportDocument.set' })
  setTransportDocument(@Payload() dto: SetOrderTransportDocumentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.transportDocument.set — order: ${dto.id}`);
    return this.transportDocumentsService.set(dto);
  }

  // Takes a B2B delivery back after it left, while the receiving site has not started receiving it
  @MessagePattern({ cmd: 'site.orders.deliveries.reverse' })
  reverse(
    @Payload() dto: ReverseOrderDeliveryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.orders.deliveries.reverse — order: ${dto.orderId}, delivery: ${dto.orderDeliveryId}`);
    return this.reversalsService.reverse(dto, headers.userId, leCurrencyCode);
  }

  // Returns the transport document a B2B order's next delivery travels with and whether its rule asks for one; null where
  // none applies
  @MessagePattern({ cmd: 'site.orders.transportDocument.find' })
  findTransportDocument(@Payload() dto: FindOrderTransportDocumentDto): Promise<OrderTransportDocumentDto | null> {
    this.logger.log(`site.orders.transportDocument.find — order: ${dto.id}`);
    return this.transportDocumentsService.findForOrder(dto.id);
  }

  // Returns every delivery the order left in, with the customer invoice each was billed on
  @MessagePattern({ cmd: 'site.orders.deliveries.list' })
  list(@Payload() dto: FindOrderDeliveriesDto): Promise<OrderDeliveryDto[]> {
    this.logger.log(`site.orders.deliveries.list — order: ${dto.orderId}`);
    return this.deliveriesService.findForOrder(dto.orderId);
  }
}
