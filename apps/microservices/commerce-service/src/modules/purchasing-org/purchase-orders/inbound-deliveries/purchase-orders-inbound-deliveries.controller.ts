import type { InboundDeliveryDto } from '@domain/inbound-deliveries/dto/entity/inbound-delivery.dto';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';

@Controller()
export class PoPurchaseOrdersInboundDeliveriesController {
  private readonly logger = new Logger(PoPurchaseOrdersInboundDeliveriesController.name);

  constructor(private readonly inboundDeliveriesService: InboundDeliveriesDomainService) {}

  // Returns one page of the inbound deliveries carrying a line of a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.inboundDeliveries' })
  inboundDeliveries(
    @Payload() data: { purchaseOrderId: string } & TableState,
  ): Promise<{ result: InboundDeliveryDto[]; count: number }> {
    this.logger.log(`po.purchaseOrders.inboundDeliveries — id: ${data.purchaseOrderId}`);
    const { purchaseOrderId, ...state } = data;
    return this.inboundDeliveriesService.findForTable(state, { purchaseOrderId });
  }
}
