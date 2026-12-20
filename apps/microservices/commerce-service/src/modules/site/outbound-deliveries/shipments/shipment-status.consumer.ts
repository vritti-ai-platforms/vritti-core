import type { ShipmentStatusChangedDto } from '@domain/outbound-deliveries/dto/request/shipment-status-changed.dto';
import { Injectable, Logger } from '@nestjs/common';
import { Consume, type MessageContext, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { OutboundDeliveriesShipmentsService } from './services/outbound-deliveries-shipments.service';

@Injectable()
export class ShipmentStatusConsumer {
  private readonly logger = new Logger(ShipmentStatusConsumer.name);

  constructor(private readonly service: OutboundDeliveriesShipmentsService) {}

  // Moves the delivery a courier's update is about; a failure is thrown, and the stream delivers the update again
  @Consume({ service: 'logistics', entity: 'shipment', action: 'status-changed' })
  async statusChanged(message: MessageEnvelope<ShipmentStatusChangedDto>, context: MessageContext): Promise<void> {
    const { shipmentId, status } = message.data;
    this.logger.log(
      `shipment.status-changed — shipment: ${shipmentId}, status: ${status}, delivery: ${context.deliveryCount}`,
    );
    await this.service.applyCourierStatus(message.orgId, message.data);
  }
}
