import type { ReceiptBlockersDto } from '@domain/import-consignments/dto/entity/receipt-blockers.dto';
import type { InboundDeliveryDto } from '@domain/inbound-deliveries/dto/entity/inbound-delivery.dto';
import type { InboundDeliveryCountsDto } from '@domain/inbound-deliveries/dto/entity/inbound-delivery-counts.dto';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';

@Controller()
export class LeInboundDeliveriesRootController {
  private readonly logger = new Logger(LeInboundDeliveriesRootController.name);

  constructor(
    private readonly deliveriesService: InboundDeliveriesDomainService,
    private readonly landingService: ImportLandingService,
  ) {}

  // Returns one inbound delivery of the legal entity's sites
  @MessagePattern({ cmd: 'le.inboundDeliveries.findById' })
  findById(@Payload() data: { id: string }): Promise<InboundDeliveryDto> {
    this.logger.log(`le.inboundDeliveries.findById — id: ${data.id}`);
    return this.deliveriesService.findById(data.id);
  }

  // Returns one page of the inbound deliveries of the legal entity's sites
  @MessagePattern({ cmd: 'le.inboundDeliveries.table' })
  table(@Payload() state: TableState): Promise<{ result: InboundDeliveryDto[]; count: number }> {
    this.logger.log('le.inboundDeliveries.table');
    return this.deliveriesService.findForTable(state);
  }

  // Counts an inbound delivery's lines, one per tab of its detail page
  @MessagePattern({ cmd: 'le.inboundDeliveries.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<InboundDeliveryCountsDto> {
    this.logger.log(`le.inboundDeliveries.findCounts — id: ${data.id}`);
    return this.deliveriesService.findCounts(data.id);
  }

  // Names what the import a delivery arrives on still needs before the delivery can be received
  @MessagePattern({ cmd: 'le.inboundDeliveries.findReceiptBlockers' })
  findReceiptBlockers(@Payload() data: { id: string }): Promise<ReceiptBlockersDto> {
    this.logger.log(`le.inboundDeliveries.findReceiptBlockers — id: ${data.id}`);
    return this.landingService.findReceiptBlockers(data.id);
  }
}
