import type {
  OutboundDeliveryCountsDto,
  OutboundDeliveryDetailDto,
  OutboundDeliveryDto,
  OutboundDeliveryTableRowDto,
} from '@domain/outbound-deliveries/dto/entity/outbound-delivery.dto';
import { FindOutboundDeliveryTransportDocumentDto } from '@domain/outbound-deliveries/dto/request/find-outbound-delivery-transport-document.dto';
import { ReverseOutboundDeliveryDto } from '@domain/outbound-deliveries/dto/request/reverse-outbound-delivery.dto';
import { SetOutboundDeliveryTransportDocumentDto } from '@domain/outbound-deliveries/dto/request/set-outbound-delivery-transport-document.dto';
import { UndoOutboundDeliveryPackingDto } from '@domain/outbound-deliveries/dto/request/undo-outbound-delivery-packing.dto';
import { UndoOutboundDeliveryPickListDto } from '@domain/outbound-deliveries/dto/request/undo-outbound-delivery-pick-list.dto';
import { UpdateOutboundDeliveryShipmentStatusDto } from '@domain/outbound-deliveries/dto/request/update-outbound-delivery-shipment-status.dto';
import { UpdateOutboundDeliveryStatusDto } from '@domain/outbound-deliveries/dto/request/update-outbound-delivery-status.dto';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { OutboundDeliveryTransportDocumentDto } from '@/modules/site/internal-supply/dto/outbound-delivery-transport-document.dto';
import { OutboundDeliveryReversalsService } from '@/modules/site/internal-supply/services/outbound-delivery-reversals.service';
import { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';
import { OutboundDeliveriesStockService } from '../packing/services/outbound-deliveries-stock.service';

@Controller()
export class OutboundDeliveriesRootController {
  private readonly logger = new Logger(OutboundDeliveriesRootController.name);

  constructor(
    private readonly service: OutboundDeliveriesDomainService,
    private readonly stockService: OutboundDeliveriesStockService,
    private readonly reversalsService: OutboundDeliveryReversalsService,
    private readonly transportDocumentsService: TransportDocumentsService,
  ) {}

  // Starts packing a delivery, or hands over one nobody ships
  @MessagePattern({ cmd: 'site.outboundDeliveries.updateStatus' })
  updateStatus(
    @Payload() dto: UpdateOutboundDeliveryStatusDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OutboundDeliveryDto> {
    this.logger.log(`site.outboundDeliveries.updateStatus — id: ${dto.id}, status: ${dto.status}`);
    return this.stockService.updateStatus(dto.id, dto.status, dto.siteAddress, dto.damagedPicks, currencyCode);
  }

  // Moves a delivery's shipment: packed for pickup, handed to our own vehicle, delivered, failed or coming back
  @MessagePattern({ cmd: 'site.outboundDeliveries.updateShipmentStatus' })
  updateShipmentStatus(
    @Payload() dto: UpdateOutboundDeliveryShipmentStatusDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OutboundDeliveryDto> {
    this.logger.log(`site.outboundDeliveries.updateShipmentStatus — id: ${dto.id}, shipment: ${dto.shipmentStatus}`);
    return this.stockService.updateShipmentStatus(
      dto.id,
      dto.shipmentStatus,
      dto.siteAddress,
      dto.damagedPicks,
      currencyCode,
      dto.shippingLocationId,
      dto.packageLocations,
    );
  }

  // Takes a packing delivery back to waiting, deleting its packages and freeing the stock set aside for it
  @MessagePattern({ cmd: 'site.outboundDeliveries.undoPickList' })
  undoPickList(
    @Payload() dto: UndoOutboundDeliveryPickListDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.undoPickList — id: ${dto.id}`);
    return this.stockService.undoPickList(dto, currencyCode);
  }

  // Reopens packing of a packed delivery with no courier booked, its packed stock kept where it waits or moved
  @MessagePattern({ cmd: 'site.outboundDeliveries.undoPacking' })
  undoPacking(@Payload() dto: UndoOutboundDeliveryPackingDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.undoPacking — id: ${dto.id}, stock: ${dto.stock}`);
    return this.stockService.undoPacking(dto);
  }

  // Records the transport document a delivery to another of our sites travels with
  @MessagePattern({ cmd: 'site.outboundDeliveries.transportDocument.set' })
  setTransportDocument(@Payload() dto: SetOutboundDeliveryTransportDocumentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.transportDocument.set — id: ${dto.id}`);
    return this.transportDocumentsService.set(dto);
  }

  // Takes a delivery to another of our sites back after it left, while the receiving site has not started receiving it
  @MessagePattern({ cmd: 'site.outboundDeliveries.reverse' })
  reverse(
    @Payload() dto: ReverseOutboundDeliveryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.reverse — id: ${dto.deliveryId}`);
    return this.reversalsService.reverse(dto, headers.userId, leCurrencyCode);
  }

  @MessagePattern({ cmd: 'site.outboundDeliveries.findById' })
  findById(@Payload() data: { id: string }): Promise<OutboundDeliveryDetailDto> {
    this.logger.log(`site.outboundDeliveries.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'site.outboundDeliveries.table' })
  table(@Payload() state: TableState): Promise<{ result: OutboundDeliveryTableRowDto[]; count: number }> {
    this.logger.log('site.outboundDeliveries.table');
    return this.service.findForTable(state);
  }

  // Counts the site's deliveries per tab
  @MessagePattern({ cmd: 'site.outboundDeliveries.findCounts' })
  findCounts(): Promise<OutboundDeliveryCountsDto> {
    this.logger.log('site.outboundDeliveries.findCounts');
    return this.service.findCounts();
  }

  // Returns the transport document a delivery to another of our sites travels with and whether its rule asks for one;
  // null where none applies
  @MessagePattern({ cmd: 'site.outboundDeliveries.transportDocument.find' })
  findTransportDocument(
    @Payload() dto: FindOutboundDeliveryTransportDocumentDto,
  ): Promise<OutboundDeliveryTransportDocumentDto | null> {
    this.logger.log(`site.outboundDeliveries.transportDocument.find — id: ${dto.id}`);
    return this.transportDocumentsService.findForDelivery(dto.id);
  }
}
