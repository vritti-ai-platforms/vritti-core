import type { ShipmentLabelsDto } from '@domain/shipments/dto/entity/shipment-labels.dto';
import { ShipmentLabelsRequestDto } from '@domain/shipments/dto/request/shipment-labels.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ShipmentLabelsService } from './services/shipment-labels.service';

@Controller()
export class ShipmentsLabelsController {
  private readonly logger = new Logger(ShipmentsLabelsController.name);

  constructor(private readonly service: ShipmentLabelsService) {}

  // Fetches the label of each of the shipment's packages from its provider
  @MessagePattern({ cmd: 'logistics.shipments.labels' })
  async labels(@Payload() dto: ShipmentLabelsRequestDto): Promise<ShipmentLabelsDto> {
    this.logger.log(`shipments.labels — ${dto.shipmentId}`);
    return this.service.labels(dto);
  }
}
