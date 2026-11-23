import { ReceivePurchaseOrderDto } from '@domain/purchase-orders/dto/request/receive-purchase-order.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrdersReceiptsService } from './services/purchase-orders-receipts.service';

@Controller()
export class PurchaseOrdersReceiptsController {
  private readonly logger = new Logger(PurchaseOrdersReceiptsController.name);

  constructor(private readonly service: PurchaseOrdersReceiptsService) {}

  // Drafts a goods receipt of a confirmed purchase order's open lines
  @MessagePattern({ cmd: 'site.purchaseOrders.receive' })
  receive(@Payload() dto: ReceivePurchaseOrderDto): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    this.logger.log(`site.purchaseOrders.receive — id: ${dto.id}, received: ${dto.receivedDate}`);
    return this.service.receive(dto);
  }
}
