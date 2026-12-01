import type { ShipmentDto } from '@domain/shipments/dto/entity/shipment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CancelShipmentDto, CreateShipmentDto, TargetShipmentsDto } from './dto/request/shipment-requests.dto';
import { ShipmentsRootService } from './services/shipments-root.service';

// Parcels booked with a logistics provider, for any caller that ships something. Reached only through core, which
// resolves the account and decrypts its credentials per call; the organization arrives as NATS headers for RLS
@Controller()
export class ShipmentsRootController {
  private readonly logger = new Logger(ShipmentsRootController.name);

  constructor(private readonly service: ShipmentsRootService) {}

  @MessagePattern({ cmd: 'logistics.shipments.create' })
  async create(@Payload() dto: CreateShipmentDto): Promise<ShipmentDto> {
    this.logger.log(`shipments.create — ${dto.referenceType}:${dto.referenceId} via ${dto.providerCode}`);
    return this.service.create(dto);
  }

  @MessagePattern({ cmd: 'logistics.shipments.cancel' })
  async cancel(@Payload() dto: CancelShipmentDto): Promise<ShipmentDto> {
    this.logger.log(`shipments.cancel — ${dto.shipmentId}`);
    return this.service.cancel(dto);
  }

  // The shipments opened for one record (an order), newest first
  @MessagePattern({ cmd: 'logistics.shipments.listByTarget' })
  async listByTarget(@Payload() dto: TargetShipmentsDto): Promise<ShipmentDto[]> {
    return this.service.listByTarget(dto.targetId);
  }
}
