import { PurchaseOrderScheduleLineRefDto } from '@domain/purchase-orders/dto/request/purchase-order-schedule-line-ref.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PurchaseOrderScheduleLineDto } from '@/modules/site/purchase-orders/schedule-lines/dto/entity/purchase-order-schedule-line.dto';
import { PurchaseOrdersScheduleLinesService } from '@/modules/site/purchase-orders/schedule-lines/services/purchase-orders-schedule-lines.service';

@Controller()
export class LePurchaseOrdersScheduleLinesController {
  private readonly logger = new Logger(LePurchaseOrdersScheduleLinesController.name);

  constructor(private readonly service: PurchaseOrdersScheduleLinesService) {}

  // Cancels what a schedule line of a PO past its draft still has open
  @MessagePattern({ cmd: 'le.purchaseOrders.items.scheduleLines.cancel' })
  cancel(@Payload() dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.items.scheduleLines.cancel — id: ${dto.id}, line: ${dto.scheduleLineId}`);
    return this.service.cancel(dto);
  }

  // Returns the schedule lines of a PO line with their purchases and fill
  @MessagePattern({ cmd: 'le.purchaseOrders.items.scheduleLines' })
  findForLine(@Payload() data: { id: string; itemId: string }): Promise<PurchaseOrderScheduleLineDto[]> {
    this.logger.log(`le.purchaseOrders.items.scheduleLines — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findForLine(data.id, data.itemId);
  }

  // Takes a schedule line off a draft PO
  @MessagePattern({ cmd: 'le.purchaseOrders.items.scheduleLines.remove' })
  remove(@Payload() dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.items.scheduleLines.remove — id: ${dto.id}, line: ${dto.scheduleLineId}`);
    return this.service.remove(dto);
  }
}
