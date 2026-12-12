import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { ReceivePurchaseOrderDto } from '@domain/purchase-orders/dto/request/receive-purchase-order.dto';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrderStatusValues } from '@/db/schema';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';

@Injectable()
export class PurchaseOrdersReceiptsService {
  private readonly logger = new Logger(PurchaseOrdersReceiptsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly deliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly progressService: PurchaseProgressService,
  ) {}

  // Drafts a receipt of a confirmed PO's open lines through a delivery created behind it, each line at what it still has
  // free to receive, and tells the purchases its lines are scheduled for, in one transaction
  async receive(dto: ReceivePurchaseOrderDto): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    if (po.status !== PurchaseOrderStatusValues.CONFIRMED) {
      throw new BadRequestException({
        label: 'Cannot Receive',
        detail: `"${po.poNumber}" is not confirmed; goods are received only against a confirmed purchase order.`,
      });
    }
    await this.supplierTermsService.assertPurchasable(
      po.supplierId,
      po.siteId,
      PurchaseOrdersDomainService.termsScopeOf(po),
    );
    const orderLines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const orderLineIds = orderLines.map((line) => line.id);
    const remainingByLine = await this.deliveryLinesService.findRemainingToDeliver(orderLineIds);

    const receipt = await this.database.runInTransaction(async () => {
      const created = await this.orderingService.receiveOpenLines(
        {
          siteId: po.siteId,
          supplierId: po.supplierId,
          nothingToReceiveDetail: `No line of "${po.poNumber}" has quantity left to receive.`,
        },
        orderLines,
        remainingByLine,
        dto,
      );
      await this.progressService.notifyOrderLines(orderLineIds);
      return created;
    });
    this.logger.log(`purchaseOrders.receive — ${po.poNumber}, receipt: ${receipt.data.grNumber}`);
    return {
      success: true,
      message: `Goods receipt "${receipt.data.grNumber}" drafted for "${po.poNumber}".`,
      data: receipt.data,
    };
  }
}
