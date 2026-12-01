import type { GoodsReceiptDto } from '@domain/goods-receipts/dto/entity/goods-receipt.dto';
import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';

@Controller()
export class PoPurchaseOrdersGoodsReceiptsController {
  private readonly logger = new Logger(PoPurchaseOrdersGoodsReceiptsController.name);

  constructor(private readonly goodsReceiptsService: GoodsReceiptsDomainService) {}

  // Returns one page of the goods receipts counted against a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.goodsReceipts' })
  goodsReceipts(
    @Payload() data: { purchaseOrderId: string } & TableState,
  ): Promise<{ result: GoodsReceiptDto[]; count: number }> {
    this.logger.log(`po.purchaseOrders.goodsReceipts — id: ${data.purchaseOrderId}`);
    const { purchaseOrderId, ...state } = data;
    return this.goodsReceiptsService.findForTable(state, { purchaseOrderId });
  }
}
