import type { ShipmentTrackingDto } from '@domain/shipments/dto/entity/shipment-tracking.dto';
import { TrackShipmentDto } from '@domain/shipments/dto/request/track-shipment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ShipmentTrackService } from './services/shipment-track.service';

@Controller()
export class ShipmentsTrackingController {
  private readonly logger = new Logger(ShipmentsTrackingController.name);

  constructor(private readonly service: ShipmentTrackService) {}

  // Reads the shipment's tracking from its provider and moves the shipment by it
  @MessagePattern({ cmd: 'logistics.shipments.track' })
  async track(@Payload() dto: TrackShipmentDto): Promise<ShipmentTrackingDto> {
    this.logger.log(`shipments.track — ${dto.shipmentId}`);
    return this.service.track(dto);
  }
}
