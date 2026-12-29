import type { OrderedScheduleLine } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseOrderScheduleLineRefDto } from '@domain/purchase-orders/dto/request/purchase-order-schedule-line-ref.dto';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchaseOrderScheduleLineDto } from '../dto/entity/purchase-order-schedule-line.dto';

@Injectable()
export class PurchaseOrdersScheduleLinesService {
  private readonly logger = new Logger(PurchaseOrdersScheduleLinesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly progressService: PurchaseProgressService,
  ) {}

  // Cancels what a schedule line of a PO to one of our own sites past its draft still has open, so its allocation is ready to order again; a PO
  // left with nothing open is cancelled or marked delivery completed, and the purchases it is scheduled for are told, in
  // one transaction
  async cancel(dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    const { po, scheduleLine } = await this.findOnLineOrThrow(dto);
    if (po.supplyingSiteId === null) {
      throw new ConflictException({
        label: 'Mark the Delivery Completed',
        detail: `"${po.poNumber}" is to a supplier: when no more is coming, mark the line's delivery completed instead.`,
      });
    }
    await this.database.runInTransaction(async () => {
      const change = await this.orderingService.cancelOpen([scheduleLine]);
      await this.progressService.notifyOrderLines([scheduleLine.purchaseOrderItemId, ...change.purchaseOrderItemIds]);
    });
    this.logger.log(`purchaseOrders.items.scheduleLines.cancel — ${po.poNumber}, schedule line: ${scheduleLine.id}`);
    return { success: true, message: `What was open on the schedule line of "${po.poNumber}" is cancelled.` };
  }

  // Returns the schedule lines of a PO line, earliest delivery date first, each with the purchase it orders for and what
  // the line's receipts and invoices fill of it
  async findForLine(id: string, itemId: string): Promise<PurchaseOrderScheduleLineDto[]> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const line = await this.itemsService.findOnPurchaseOrderOrThrow(po.id, itemId);
    const rows = await this.scheduleLinesService.findForLine(po.id, line.id);
    const fills = this.scheduleLinesService.fillScheduleLines(
      {
        receivedPrimaryQty: new Decimal(line.receivedPrimaryQty).minus(line.returnedPrimaryQty).toNumber(),
        inTransitPrimaryQty: 0,
        invoicedPrimaryQty: line.invoicedPrimaryQty,
      },
      rows,
    );
    return rows.map((row) =>
      PurchaseOrderScheduleLineDto.from(
        row,
        fills.find((fill) => fill.scheduleLineId === row.id),
      ),
    );
  }

  // Takes a schedule line off a draft PO, so its allocation is ready to order again: its line follows what is left on it
  // and goes without schedule lines, and the draft goes without lines, in one transaction
  async remove(dto: PurchaseOrderScheduleLineRefDto): Promise<SuccessResponseDto> {
    const { po, scheduleLine } = await this.findOnLineOrThrow(dto);
    const change = await this.database.runInTransaction(() => this.orderingService.removeScheduleLines([scheduleLine]));
    this.logger.log(`purchaseOrders.items.scheduleLines.remove — ${po.poNumber}, schedule line: ${scheduleLine.id}`);
    return {
      success: true,
      message:
        change.deletedOrderNumbers.length > 0
          ? `Schedule line removed; draft "${po.poNumber}" had nothing left and was deleted.`
          : `Schedule line removed from "${po.poNumber}".`,
    };
  }

  // Loads a schedule line on the given line of a PO the caller may act on, throwing when it is not on it
  private async findOnLineOrThrow(
    dto: PurchaseOrderScheduleLineRefDto,
  ): Promise<{ po: { poNumber: string; supplyingSiteId: string | null }; scheduleLine: OrderedScheduleLine }> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
    const [scheduleLine] = await this.scheduleLinesService.findOrderedByIds([dto.scheduleLineId]);
    if (!scheduleLine || scheduleLine.purchaseOrderId !== po.id || scheduleLine.purchaseOrderItemId !== dto.itemId) {
      throw new NotFoundException('Schedule line not found on this purchase order line.');
    }
    return { po, scheduleLine };
  }
}
