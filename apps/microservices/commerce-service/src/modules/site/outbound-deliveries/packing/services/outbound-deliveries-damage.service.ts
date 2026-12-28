import { piecesTogether } from '@domain/delivery-allocations/counted-stock';
import { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type {
  ReleasedStock,
  WeightCorrection,
} from '@domain/delivery-allocations/services/delivery-allocations.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { StockAdjustmentLineItemsDomainService } from '@domain/stock-adjustment-line-items/services/stock-adjustment-line-items.service';
import { StockAdjustmentLinesDomainRepository } from '@domain/stock-adjustment-lines/repositories/stock-adjustment-lines.repository';
import { StockAdjustmentLinesDomainService } from '@domain/stock-adjustment-lines/services/stock-adjustment-lines.service';
import { StockAdjustmentsDomainRepository } from '@domain/stock-adjustments/repositories/stock-adjustments.repository';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { SerialStatusValues, StockAdjustmentTypeValues } from '@/db/schema';
import { StockAdjustmentsService } from '../../../stock-adjustments/root/services/stock-adjustments-root.service';

// Stock a delivery gave up because it is damaged, with what staff noted about it
export type DamagedStock = ReleasedStock & { note?: string };

export type DamageKind = 'pick' | 'packaging';

const DAMAGE_REASONS: Record<DamageKind, string> = {
  pick: 'damaged while packing',
  packaging: 'packaging wasted while packing',
};

// Writes off stock a delivery gave up as damaged: a pick found damaged, or package material that was wasted. The stock
// is already free again when it gets here, so it leaves the shelf the way any damaged stock does: through a published
// Damage stock adjustment, one for each stock item, which records the quantity, the lot and location it sat in and
// what it cost. A serial-numbered unit is then marked damaged rather than consumed, so the unit itself says what
// became of it. It also corrects the weight of stock whose last pieces weighed something else as they were picked
@Injectable()
export class OutboundDeliveriesDamageService {
  private readonly logger = new Logger(OutboundDeliveriesDamageService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly adjustmentsService: StockAdjustmentsService,
    private readonly adjustmentsRepository: StockAdjustmentsDomainRepository,
    private readonly linesService: StockAdjustmentLinesDomainService,
    private readonly linesRepository: StockAdjustmentLinesDomainRepository,
    private readonly lineItemsService: StockAdjustmentLineItemsDomainService,
  ) {}

  // Runs in the caller's transaction, so a write-off that fails takes the delivery's change back with it
  async writeOff(
    deliveryId: string,
    stock: DamagedStock[],
    leCurrencyCode: string,
    kind: DamageKind = 'pick',
  ): Promise<void> {
    if (stock.length === 0) return;
    return this.database.runInTransaction(async () => {
      const delivery = await this.allocationsRepository.findDelivery(deliveryId);
      if (!delivery) throw new NotFoundException('Delivery not found.');

      for (const inventoryItemId of new Set(stock.map((row) => row.inventoryItemId))) {
        const ofItem = stock.filter((row) => row.inventoryItemId === inventoryItemId);
        const notes = [...new Set(ofItem.flatMap((row) => (row.note ? [row.note] : [])))];
        const created = await this.adjustmentsService.create({
          inventoryItemId,
          type: StockAdjustmentTypeValues.DAMAGE,
          reason: [`Delivery ${delivery.deliveryNumber} — ${DAMAGE_REASONS[kind]}`, ...notes].join('. '),
        });
        const adjustment = await this.adjustmentsRepository.findByIdWithItem(created.data.id);
        if (!adjustment) throw new NotFoundException('Stock adjustment not found.');

        const serialIds: string[] = [];
        for (const quantId of new Set(ofItem.map((row) => row.quantId))) {
          const ofQuant = ofItem.filter((row) => row.quantId === quantId);
          const quantity = ofQuant.reduce((total, row) => total.plus(row.quantity), new Decimal(0)).toNumber();
          const line = await this.linesService.addChangeLine(adjustment, {
            quantId,
            uomId: adjustment.inventoryItemUomId,
            uomQty: quantity,
            primaryUomQty: quantity,
            packQty: piecesTogether(ofQuant),
          });
          for (const row of ofQuant) {
            if (!row.serialId) continue;
            const unit = await this.quantsRepository.findSerialForUpdate(row.serialId);
            if (!unit) throw new NotFoundException('Serial number not found.');
            await this.lineItemsService.addLineItem(adjustment, line.id, { serialNumber: unit.serialNumber });
            serialIds.push(unit.id);
          }
          await this.linesRepository.refreshIsBalanced(line.id, adjustment.inventoryItemTracking);
        }

        await this.adjustmentsService.publish(adjustment.id, leCurrencyCode);
        // Publishing marks the units consumed, as it does for any stock leaving; these left because they are damaged
        await this.quantsRepository.setSerialStatus(serialIds, SerialStatusValues.DAMAGED);
        this.logger.log(
          `Outbound delivery ${delivery.deliveryNumber} — ${ofItem.length} ${kind} row(s) written off as adjustment ${adjustment.code}`,
        );
      }
    });
  }

  // Brings stock to what its last pieces weighed as a delivery picked them, through a published Correction, in the
  // caller's transaction: the pieces stay and only their weight changes
  async correctWeight(deliveryId: string, correction: WeightCorrection, leCurrencyCode: string): Promise<void> {
    const delivery = await this.allocationsRepository.findDelivery(deliveryId);
    if (!delivery) throw new NotFoundException('Delivery not found.');
    const created = await this.adjustmentsService.create({
      inventoryItemId: correction.inventoryItemId,
      type: StockAdjustmentTypeValues.CORRECTION,
      reason: `Delivery ${delivery.deliveryNumber} — weighed while picking`,
    });
    const adjustment = await this.adjustmentsRepository.findByIdWithItem(created.data.id);
    if (!adjustment) throw new NotFoundException('Stock adjustment not found.');
    await this.linesService.addChangeLine(adjustment, {
      quantId: correction.quantId,
      uomId: adjustment.inventoryItemUomId,
      uomQty: correction.quantity,
      primaryUomQty: correction.quantity,
      packQty: 0,
    });
    await this.adjustmentsService.publish(adjustment.id, leCurrencyCode);
  }
}
