import type { ReceiptBlockersDto } from '@domain/import-consignments/dto/entity/receipt-blockers.dto';
import type { InboundDeliveryDto } from '@domain/inbound-deliveries/dto/entity/inbound-delivery.dto';
import type { InboundDeliveryCountsDto } from '@domain/inbound-deliveries/dto/entity/inbound-delivery-counts.dto';
import { CreateInboundDeliveryDto } from '@domain/inbound-deliveries/dto/request/create-inbound-delivery.dto';
import { SetInboundDeliveryStatusDto } from '@domain/inbound-deliveries/dto/request/set-inbound-delivery-status.dto';
import { UpdateInboundDeliveryDto } from '@domain/inbound-deliveries/dto/request/update-inbound-delivery.dto';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { ImportLandingService } from '../../import-landing/services/import-landing.service';
import { InboundDeliveriesService } from './services/inbound-deliveries-root.service';

@Controller()
export class InboundDeliveriesRootController {
  private readonly logger = new Logger(InboundDeliveriesRootController.name);

  constructor(
    private readonly deliveriesService: InboundDeliveriesDomainService,
    private readonly service: InboundDeliveriesService,
    private readonly landingService: ImportLandingService,
  ) {}

  // Creates a planned inbound delivery of a supplier at the site
  @MessagePattern({ cmd: 'site.inboundDeliveries.create' })
  create(
    @Payload() dto: CreateInboundDeliveryDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<InboundDeliveryDto>> {
    this.logger.log(`site.inboundDeliveries.create — supplier: ${dto.supplierId}`);
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    return this.service.create(dto);
  }

  // Changes an inbound delivery's expected date, carrier, tracking number, supplier's delivery note or notes
  @MessagePattern({ cmd: 'site.inboundDeliveries.update' })
  update(@Payload() dto: UpdateInboundDeliveryDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inboundDeliveries.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Moves an inbound delivery to in transit, arrived or cancelled
  @MessagePattern({ cmd: 'site.inboundDeliveries.setStatus' })
  setStatus(@Payload() dto: SetInboundDeliveryStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inboundDeliveries.setStatus — id: ${dto.id}, status: ${dto.status}`);
    return this.service.setStatus(dto);
  }

  // Returns one inbound delivery
  @MessagePattern({ cmd: 'site.inboundDeliveries.findById' })
  findById(@Payload() data: { id: string }): Promise<InboundDeliveryDto> {
    this.logger.log(`site.inboundDeliveries.findById — id: ${data.id}`);
    return this.deliveriesService.findById(data.id);
  }

  // Returns one page of the site's inbound deliveries
  @MessagePattern({ cmd: 'site.inboundDeliveries.table' })
  table(@Payload() state: TableState): Promise<{ result: InboundDeliveryDto[]; count: number }> {
    this.logger.log('site.inboundDeliveries.table');
    return this.deliveriesService.findForTable(state);
  }

  // Counts an inbound delivery's lines, one per tab of its detail page
  @MessagePattern({ cmd: 'site.inboundDeliveries.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<InboundDeliveryCountsDto> {
    this.logger.log(`site.inboundDeliveries.findCounts — id: ${data.id}`);
    return this.deliveriesService.findCounts(data.id);
  }

  // Names what the import a delivery arrives on still needs before the delivery can be received
  @MessagePattern({ cmd: 'site.inboundDeliveries.findReceiptBlockers' })
  findReceiptBlockers(@Payload() data: { id: string }): Promise<ReceiptBlockersDto> {
    this.logger.log(`site.inboundDeliveries.findReceiptBlockers — id: ${data.id}`);
    return this.landingService.findReceiptBlockers(data.id);
  }

  // Deletes a planned inbound delivery without lines
  @MessagePattern({ cmd: 'site.inboundDeliveries.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`site.inboundDeliveries.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
