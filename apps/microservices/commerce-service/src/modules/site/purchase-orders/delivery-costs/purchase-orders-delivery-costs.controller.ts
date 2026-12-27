import type { PurchaseOrderDeliveryCostsDto } from '@domain/purchase-orders/dto/entity/purchase-order-delivery-costs.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PurchaseOrdersDeliveryCostsService } from './services/purchase-orders-delivery-costs.service';

@Controller()
export class PurchaseOrdersDeliveryCostsController {
  private readonly logger = new Logger(PurchaseOrdersDeliveryCostsController.name);

  constructor(private readonly service: PurchaseOrdersDeliveryCostsService) {}

  // Returns a purchase order's delivery costs
  @MessagePattern({ cmd: 'site.purchaseOrders.deliveryCosts' })
  find(@Payload() data: { id: string }): Promise<PurchaseOrderDeliveryCostsDto> {
    this.logger.log(`site.purchaseOrders.deliveryCosts — id: ${data.id}`);
    return this.service.findForOrder(data.id);
  }
}
