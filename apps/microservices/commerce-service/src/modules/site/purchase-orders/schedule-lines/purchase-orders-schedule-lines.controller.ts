import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { PurchaseOrderScheduleLineDto } from './dto/entity/purchase-order-schedule-line.dto';
import { PurchaseOrdersScheduleLinesService } from './services/purchase-orders-schedule-lines.service';

@Controller()
export class PurchaseOrdersScheduleLinesController {
  private readonly logger = new Logger(PurchaseOrdersScheduleLinesController.name);

  constructor(private readonly service: PurchaseOrdersScheduleLinesService) {}

  // Returns the schedule lines of a PO line with their purchases and fill
  @MessagePattern({ cmd: 'site.purchaseOrders.items.scheduleLines' })
  findForLine(@Payload() data: { id: string; itemId: string }): Promise<PurchaseOrderScheduleLineDto[]> {
    this.logger.log(`site.purchaseOrders.items.scheduleLines — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findForLine(data.id, data.itemId);
  }
}
