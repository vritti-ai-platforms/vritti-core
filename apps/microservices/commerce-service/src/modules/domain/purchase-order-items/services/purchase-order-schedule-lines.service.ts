import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import {
  type PurchaseOrder,
  type PurchaseOrderItem,
  type PurchaseOrderScheduleLine,
  PurchaseOrderStatusValues,
} from '@/db/schema';
import {
  type OrderedScheduleLine,
  PurchaseOrderScheduleLinesDomainRepository,
  type PurchaseScheduleLineRow,
} from '../repositories/purchase-order-schedule-lines.repository';

export interface ScheduledQuantity {
  deliveryDate: string;
  uomQty: number;
  primaryUomQty: number;
}

export interface AllocationScheduledQuantity extends ScheduledQuantity {
  allocationId: string;
}

export interface ScheduleLineCounters {
  receivedPrimaryQty: number;
  inTransitPrimaryQty: number;
  invoicedPrimaryQty: number;
}

export interface ScheduleLineFill {
  scheduleLineId: string;
  allocationId: string | null;
  duePrimaryQty: number;
  receivedPrimaryQty: number;
  inTransitPrimaryQty: number;
  invoicedPrimaryQty: number;
}

export type FillableScheduleLine = Pick<
  PurchaseOrderScheduleLine,
  'id' | 'purchaseItemAllocationId' | 'deliveryDate' | 'primaryUomQty' | 'cancelledPrimaryQty'
>;

@Injectable()
export class PurchaseOrderScheduleLinesDomainService {
  private readonly logger = new Logger(PurchaseOrderScheduleLinesDomainService.name);

  constructor(private readonly repository: PurchaseOrderScheduleLinesDomainRepository) {}

  // Schedules a PO line's quantity once per allocation it orders, in the caller's transaction
  async addForAllocations(
    purchaseOrderItemId: string,
    allocations: AllocationScheduledQuantity[],
  ): Promise<PurchaseOrderScheduleLine[]> {
    return this.repository.createMany(
      allocations.map((allocation) => ({
        purchaseOrderItemId,
        purchaseItemAllocationId: allocation.allocationId,
        deliveryDate: allocation.deliveryDate,
        uomQty: allocation.uomQty,
        primaryUomQty: allocation.primaryUomQty,
      })),
    );
  }

  // Schedules a manual PO line's own quantity, which no allocation orders
  addManual(purchaseOrderItemId: string, quantity: ScheduledQuantity): Promise<PurchaseOrderScheduleLine> {
    return this.repository.create({
      purchaseOrderItemId,
      purchaseItemAllocationId: null,
      deliveryDate: quantity.deliveryDate,
      uomQty: quantity.uomQty,
      primaryUomQty: quantity.primaryUomQty,
    });
  }

  // Moves a line's only schedule line to the line's delivery date and quantity
  async updateToMatchLine(scheduleLineId: string, quantity: ScheduledQuantity): Promise<void> {
    await this.repository.update(scheduleLineId, quantity);
  }

  // Cancels what each schedule line of the given PO lines still has open (due less what the line's receipts fill of it),
  // earliest delivery date first, only the named schedule lines when given, in the caller's transaction; returns the
  // primary quantity it cancelled
  async cancelOpen(
    lines: Pick<PurchaseOrderItem, 'id' | 'receivedPrimaryQty'>[],
    onlyIds?: Set<string>,
  ): Promise<number> {
    const scheduleLines = _.groupBy(
      await this.repository.findByLineIds(lines.map((line) => line.id)),
      (scheduleLine) => scheduleLine.purchaseOrderItemId,
    );
    let cancelled = new Decimal(0);
    for (const line of lines) {
      const fills = this.fillScheduleLines(
        { receivedPrimaryQty: line.receivedPrimaryQty, inTransitPrimaryQty: 0, invoicedPrimaryQty: 0 },
        scheduleLines[line.id] ?? [],
      );
      for (const fill of fills) {
        if (onlyIds && !onlyIds.has(fill.scheduleLineId)) continue;
        const open = new Decimal(fill.duePrimaryQty).minus(fill.receivedPrimaryQty);
        if (open.lte(0)) continue;
        await this.repository.addToCancelled(fill.scheduleLineId, open.toNumber());
        cancelled = cancelled.plus(open);
      }
    }
    return cancelled.toNumber();
  }

  // Returns the schedule lines of the given PO lines, earliest delivery date first
  findByLineIds(purchaseOrderItemIds: string[]): Promise<PurchaseOrderScheduleLine[]> {
    return this.repository.findByLineIds(purchaseOrderItemIds);
  }

  // Returns the schedule lines of the given allocations, earliest delivery date first
  findByAllocationIds(allocationIds: string[]): Promise<PurchaseOrderScheduleLine[]> {
    return this.repository.findByAllocationIds(allocationIds);
  }

  // Returns each distinct purchase whose allocations are scheduled on the given PO lines
  findPurchaseIds(purchaseOrderItemIds: string[]): Promise<string[]> {
    return this.repository.findPurchaseIds(_.uniq(purchaseOrderItemIds));
  }

  // Returns the schedule lines of a purchase's allocations with their PO and its status, earliest delivery date first
  findForPurchase(purchaseId: string): Promise<OrderedScheduleLine[]> {
    return this.repository.findOrdered({ purchaseId });
  }

  // Returns the given schedule lines with their PO and its status
  findOrderedByIds(ids: string[]): Promise<OrderedScheduleLine[]> {
    return this.repository.findOrdered({ ids: _.uniq(ids) });
  }

  // Returns the schedule lines of a PO's line with the purchase each orders for, earliest delivery date first
  findForLine(purchaseOrderId: string, purchaseOrderItemId: string): Promise<PurchaseScheduleLineRow[]> {
    return this.repository.findForLine(purchaseOrderId, purchaseOrderItemId);
  }

  // Whether any line of the PO orders an allocation of a purchase
  hasAllocationLines(purchaseOrderId: string): Promise<boolean> {
    return this.repository.hasAllocationLines(purchaseOrderId);
  }

  // Spreads a PO line's received, in-transit and invoiced primary quantities over its schedule lines earliest delivery
  // date first (ties by id), each up to what it is due; what is left over (free goods, over-delivery) stays on the line
  fillScheduleLines(counters: ScheduleLineCounters, scheduleLines: FillableScheduleLine[]): ScheduleLineFill[] {
    const received = new Decimal(counters.receivedPrimaryQty);
    const reached = received.plus(counters.inTransitPrimaryQty);
    const invoiced = new Decimal(counters.invoicedPrimaryQty);
    let dueBefore = new Decimal(0);
    return _.orderBy(scheduleLines, ['deliveryDate', 'id'], ['asc', 'asc']).map((scheduleLine) => {
      const due = new Decimal(scheduleLine.primaryUomQty).minus(scheduleLine.cancelledPrimaryQty);
      const spread = (total: Decimal) => Decimal.min(due, Decimal.max(total.minus(dueBefore), 0));
      const filledReceived = spread(received);
      const fill = {
        scheduleLineId: scheduleLine.id,
        allocationId: scheduleLine.purchaseItemAllocationId,
        duePrimaryQty: due.toNumber(),
        receivedPrimaryQty: filledReceived.toNumber(),
        inTransitPrimaryQty: spread(reached).minus(filledReceived).toNumber(),
        invoicedPrimaryQty: spread(invoiced).toNumber(),
      };
      dueBefore = dueBefore.plus(due);
      return fill;
    });
  }

  // Removes schedule lines from a draft PO's lines, returning the ones it removed so the caller resyncs their lines
  async removeFromDraft(
    po: Pick<PurchaseOrder, 'id' | 'poNumber' | 'status'>,
    ids: string[],
  ): Promise<PurchaseOrderScheduleLine[]> {
    if (po.status !== PurchaseOrderStatusValues.DRAFT) {
      throw new ConflictException({
        label: 'Not a Draft',
        detail: `"${po.poNumber}" is ${po.status}, so its schedule lines can only be cancelled, not removed.`,
      });
    }
    const removed = await this.repository.deleteOnPurchaseOrder(po.id, ids);
    this.logger.log(`Removed ${pluralize('schedule line', removed.length, true)} from PO ${po.poNumber}`);
    return removed;
  }
}
