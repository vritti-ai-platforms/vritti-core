import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type DeliveryShipmentStatus,
  DeliveryShipmentStatusValues,
  InventoryTrackingValues,
  type NewOutboundDelivery,
  type NewOutboundDeliveryTransferTerms,
  OPEN_OUTBOUND_DELIVERY_STATUSES,
  type OutboundDelivery,
  type OutboundDeliveryItem,
  type OutboundDeliveryKind,
  OutboundDeliveryKindValues,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues,
  type OutboundDeliveryTransferTerms,
  outboundDeliveries,
} from '@/db/schema';
import { OrderOutboundDeliveryDto } from '../dto/entity/order-outbound-delivery.dto';
import {
  OutboundDeliveryCountsDto,
  OutboundDeliveryDetailDto,
  OutboundDeliveryDto,
  OutboundDeliveryTableRowDto,
} from '../dto/entity/outbound-delivery.dto';
import {
  deliveryActions,
  OutboundDeliveryActionValues,
  type OutboundDeliveryUndoAction,
} from '../outbound-delivery-flow';
import {
  COURIER_DRIVEN_STATUSES,
  COURIER_REPORTED_STATUSES,
  COURIER_STATUS_MOVES,
  HOLDABLE_OUTBOUND_DELIVERY_STATUSES,
  OUTBOUND_DELIVERY_STATUS_TRANSITIONS,
  OUTBOUND_DELIVERY_UNDO_STEPS,
  SHIPMENT_DELIVERY_EFFECT,
  SHIPMENT_REQUIRES_DELIVERY,
  SHIPMENT_STATUS_TRANSITIONS,
  SHIPMENT_UNDO_STEPS,
} from '../outbound-delivery-transitions';
import {
  OutboundDeliveriesDomainRepository,
  type OutboundDeliveryItemRow,
} from '../repositories/outbound-deliveries.repository';

// The transport document a delivery travels with: its kind as the rule names it, its number and its date
export interface OutboundDeliveryTransportDocument {
  name: string;
  number: string;
  date: string;
}

// One line a new delivery carries: an order line in its own unit, or a PO line in its item's stock unit — or in the
// piece unit named, for an item counted in pieces of its own weight
export type NewOutboundDeliveryLine =
  | { source: 'order'; orderItemId: string; name: string; code: string | null; quantity: number }
  | {
      source: 'purchaseOrder';
      purchaseOrderItemId: string;
      inventoryItemId: string;
      name: string;
      code: string | null;
      quantity: number;
      packUomId: string | null;
    };

// What a new delivery is: what it carries, to whom, and for a delivery to one of our sites what it moves and bills by
export interface NewOutboundDeliveryInput {
  kind: OutboundDeliveryKind;
  partyId: string | null;
  receivingSiteId: string | null;
  // Whether a courier or our own vehicle carries it; one handed over at the counter has no shipment
  shipped: boolean;
  shipTo: { name: string | null; phone: string | null; address: Address | null };
  onHold: boolean;
  holdReason: string | null;
  lines: NewOutboundDeliveryLine[];
  transferTerms: Omit<NewOutboundDeliveryTransferTerms, 'outboundDeliveryId'> | null;
}

// A line cut down to what it packed as its delivery left, and how much of it stayed behind
export interface OutboundDeliveryShortfall {
  item: OutboundDeliveryItemRow;
  shipped: number;
  left: number;
}

@Injectable()
export class OutboundDeliveriesDomainService {
  private readonly logger = new Logger(OutboundDeliveriesDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    deliveryNumber: { column: outboundDeliveries.deliveryNumber, type: 'string' },
    shipToName: { column: outboundDeliveries.shipToName, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    ...OutboundDeliveriesDomainService.SEARCH_FIELD_MAP,
    status: { column: outboundDeliveries.status, type: 'string' },
    shipmentStatus: { column: outboundDeliveries.shipmentStatus, type: 'string' },
    kind: { column: outboundDeliveries.kind, type: 'string' },
    receivingSiteId: { column: outboundDeliveries.receivingSiteId, type: 'string' },
  };

  constructor(private readonly repository: OutboundDeliveriesDomainRepository) {}

  // Opens a delivery at the site the transaction is in, waiting to be packed, with its lines and, to one of our sites,
  // what it moves and bills by
  async create(input: NewOutboundDeliveryInput): Promise<OutboundDelivery> {
    if (input.lines.length === 0) {
      throw new BadRequestException({
        label: 'Nothing To Deliver',
        detail: 'An outbound delivery needs at least one line.',
      });
    }
    const delivery = await this.repository.createDelivery({
      kind: input.kind,
      status: OutboundDeliveryStatusValues.WAITING,
      shipmentStatus: input.shipped ? DeliveryShipmentStatusValues.NOT_SHIPPED : null,
      onHold: input.onHold,
      holdReason: input.holdReason,
      partyId: input.partyId,
      receivingSiteId: input.receivingSiteId,
      shipToName: input.shipTo.name,
      shipToPhone: input.shipTo.phone,
      shipToAddress: input.shipTo.address,
    });
    await this.addLines(delivery, input.lines);
    if (input.transferTerms) {
      await this.repository.createTransferTerms({ ...input.transferTerms, outboundDeliveryId: delivery.id });
    }
    this.logger.log(`Delivery ${delivery.deliveryNumber} opened with ${input.lines.length} line(s)`);
    return delivery;
  }

  // Adds lines to a delivery still waiting to be packed
  async addLines(delivery: OutboundDelivery, lines: NewOutboundDeliveryLine[]): Promise<OutboundDeliveryItem[]> {
    if (delivery.status !== OutboundDeliveryStatusValues.WAITING) throw notWaiting(delivery);
    return this.repository.createItems(
      lines.map((line) =>
        line.source === 'order'
          ? {
              outboundDeliveryId: delivery.id,
              orderItemId: line.orderItemId,
              name: line.name,
              code: line.code,
              quantity: line.quantity,
            }
          : {
              outboundDeliveryId: delivery.id,
              purchaseOrderItemId: line.purchaseOrderItemId,
              inventoryItemId: line.inventoryItemId,
              name: line.name,
              code: line.code,
              quantity: line.quantity,
              packUomId: line.packUomId,
            },
      ),
    );
  }

  // Refuses lines of a PO the site the transaction is in can't send: an item it doesn't carry, or one tracked by serial
  // number, which moving stock between our sites doesn't handle yet. Answers the carried items by id
  async assertTransferable(
    inventoryItemIds: string[],
    siteId: string,
    poNumber: string,
  ): Promise<Map<string, { name: string; sku: string }>> {
    const carried = await this.repository.findSiteInventoryItems(inventoryItemIds, siteId);
    const missing = inventoryItemIds.filter((id) => !carried.some((item) => item.id === id));
    if (missing.length > 0) {
      throw new ConflictException({
        label: 'Not Carried',
        detail: `The supplying site no longer carries ${pluralize('item', missing.length, true)} of ${poNumber}.`,
      });
    }
    const serial = carried.filter(
      (item) =>
        item.tracking === InventoryTrackingValues.SERIAL || item.tracking === InventoryTrackingValues.LOT_SERIAL,
    );
    if (serial.length > 0) {
      throw new ConflictException({
        label: 'Serial-Tracked Items',
        detail: `${serial.map((item) => item.name).join(', ')} ${serial.length === 1 ? 'is' : 'are'} tracked by serial number, which moving stock between our sites doesn't handle yet.`,
      });
    }
    return new Map(carried.map((item) => [item.id, { name: item.name, sku: item.sku }]));
  }

  // Moves the delivery to a status staff may set by hand: starting to pack it, or handing over one nobody ships. A
  // paused delivery takes nothing, and on a shipped one the goods issue is the courier's, or our vehicle's, to report
  // through the shipment status
  async updateStatus(id: string, status: OutboundDeliveryStatus): Promise<OutboundDelivery> {
    const existing = await this.requireDelivery(id);
    if (existing.onHold) throw onHold(existing);
    if (OUTBOUND_DELIVERY_UNDO_STEPS[existing.status]?.to === status) throw undoOnly();
    if (!OUTBOUND_DELIVERY_STATUS_TRANSITIONS[existing.status].includes(status)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail: `An outbound delivery that is ${existing.status} cannot be moved to ${status}.`,
      });
    }
    if (status === OutboundDeliveryStatusValues.PACKING) {
      const items = await this.repository.findItemRows(existing.id);
      if (items.length === 0) {
        throw new BadRequestException({
          label: 'Nothing To Pack',
          detail: `${existing.deliveryNumber} carries nothing to pack.`,
        });
      }
    }
    if (existing.shipmentStatus && COURIER_DRIVEN_STATUSES.includes(status)) {
      throw new BadRequestException({
        label: 'Set By The Shipment',
        detail: 'This outbound delivery is shipped. Update its shipment status and the outbound delivery follows it.',
      });
    }
    const entity = await this.repository.update(existing.id, statusPatch(status));
    this.logger.log(`Delivery ${entity.deliveryNumber} status ${existing.status} -> ${entity.status}`);
    return entity;
  }

  // Moves the shipment to its next shipment status, and the delivery with it where the status says so — packed waits for
  // pickup, in transit is the goods issue
  async updateShipmentStatus(id: string, shipmentStatus: DeliveryShipmentStatus): Promise<OutboundDelivery> {
    const existing = await this.requireDelivery(id);
    if (!existing.shipmentStatus) {
      throw new BadRequestException({
        label: 'Not Shipped',
        detail: 'Nobody ships this outbound delivery, so it has no shipment status. Change its status instead.',
      });
    }
    if (existing.onHold) throw onHold(existing);
    if (SHIPMENT_UNDO_STEPS[existing.shipmentStatus] === shipmentStatus) throw undoOnly();
    if (!SHIPMENT_STATUS_TRANSITIONS[existing.shipmentStatus].includes(shipmentStatus)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail: `A shipment that is ${existing.shipmentStatus} cannot be moved to ${shipmentStatus}.`,
      });
    }
    const required = SHIPMENT_REQUIRES_DELIVERY[shipmentStatus];
    if (required && existing.status !== required) {
      throw new BadRequestException({
        label: 'Delivery Not Ready',
        detail: `The outbound delivery must be ${required} before its shipment can be moved to ${shipmentStatus}.`,
      });
    }
    const effect = SHIPMENT_DELIVERY_EFFECT[shipmentStatus];
    const patch: Partial<NewOutboundDelivery> =
      effect?.from.includes(existing.status) === true ? statusPatch(effect.to) : {};
    patch.shipmentStatus = shipmentStatus;
    const entity = await this.repository.update(existing.id, patch);
    this.logger.log(
      `Outbound delivery ${entity.deliveryNumber} shipment ${existing.shipmentStatus} -> ${shipmentStatus} (${entity.status})`,
    );
    return entity;
  }

  // Moves the shipment forward to what the courier reports, skipped steps included, and never back: a late or replayed
  // update behind it is ignored, a failed delivery may go out again, and delivered, returned or lost are final. The
  // first report that the courier has the parcel is the goods issue of a delivery still at the site. Null when there is
  // nothing to do
  async applyCourierStatus(id: string, shipmentStatus: DeliveryShipmentStatus): Promise<OutboundDelivery | null> {
    const existing = await this.requireDelivery(id);
    if (!COURIER_REPORTED_STATUSES.includes(shipmentStatus)) return null;
    const moves = existing.shipmentStatus ? (COURIER_STATUS_MOVES[existing.shipmentStatus] ?? []) : [];
    if (!moves.includes(shipmentStatus)) {
      if (existing.shipmentStatus !== shipmentStatus) {
        this.logger.log(
          `Outbound delivery ${existing.deliveryNumber} ignored courier update ${shipmentStatus}; its shipment stays ${existing.shipmentStatus}`,
        );
      }
      return null;
    }
    const patch: Partial<NewOutboundDelivery> = OPEN_OUTBOUND_DELIVERY_STATUSES.includes(existing.status)
      ? statusPatch(OutboundDeliveryStatusValues.SHIPPED)
      : {};
    patch.shipmentStatus = shipmentStatus;
    const entity = await this.repository.update(existing.id, patch);
    this.logger.log(
      `Outbound delivery ${entity.deliveryNumber} shipment ${existing.shipmentStatus} -> ${shipmentStatus} by courier (${entity.status})`,
    );
    return entity;
  }

  // Records what a delivery left with, in the caller's transaction: the courier booking that carried it, if any, and
  // the transport document it travels with, if one
  async recordGoodsIssue(
    delivery: OutboundDelivery,
    logisticsShipmentId: string | null,
    transportDocument: OutboundDeliveryTransportDocument | null,
  ): Promise<void> {
    await this.repository.update(delivery.id, {
      logisticsShipmentId,
      transportDocumentName: transportDocument ? transportDocument.name : null,
      transportDocumentNumber: transportDocument ? transportDocument.number : null,
      transportDocumentDate: transportDocument ? transportDocument.date : null,
    });
  }

  // Cuts each line of a delivery that just left down to what it packed, in the caller's transaction: a line that packed
  // nothing leaves the delivery. Answers with each line as it was, what it shipped and what stayed behind
  async closeShort(delivery: OutboundDelivery): Promise<OutboundDeliveryShortfall[]> {
    const items = await this.repository.findItemRows(delivery.id);
    const shortfalls = items.map((item) => ({
      item,
      shipped: item.fulfilledQuantity,
      left: new Decimal(item.quantity).minus(item.fulfilledQuantity).toNumber(),
    }));
    for (const { item, shipped, left } of shortfalls) {
      if (left <= 0 || shipped <= 0) continue;
      await this.repository.updateItem(item.id, { quantity: shipped });
    }
    await this.repository.deleteItems(shortfalls.filter((entry) => entry.shipped <= 0).map((entry) => entry.item.id));
    return shortfalls;
  }

  // Records the transport document the delivery travels with, in place of any recorded before, while it is still at
  // the site
  async setTransportDocument(
    delivery: OutboundDelivery,
    document: { name: string; number: string; date: string },
  ): Promise<SuccessResponseDto> {
    if (delivery.kind === OutboundDeliveryKindValues.SALE) {
      throw new BadRequestException({
        label: 'Not a Transfer',
        detail: `${delivery.deliveryNumber} goes to a customer; its courier carries its paperwork.`,
      });
    }
    if (!OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status)) {
      throw new ConflictException({
        label: 'Already Left',
        detail: `${delivery.deliveryNumber} has left; its transport document can no longer change.`,
      });
    }
    await this.repository.update(delivery.id, {
      transportDocumentName: document.name,
      transportDocumentNumber: document.number,
      transportDocumentDate: document.date,
    });
    this.logger.log(`Delivery ${delivery.deliveryNumber} travels with transport document ${document.number}`);
    return { success: true, message: `Transport document ${document.number} recorded on ${delivery.deliveryNumber}.` };
  }

  // Pauses or resumes a delivery with the order it carries, in the caller's transaction; a delivery packed or gone is
  // past pausing
  async setHold(delivery: OutboundDelivery, hold: { onHold: true; reason: string } | { onHold: false }): Promise<void> {
    if (hold.onHold && !HOLDABLE_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status)) {
      throw new ConflictException({
        label: 'Cannot Hold',
        detail: `${delivery.deliveryNumber} is packed; reopen its packing before putting its order on hold.`,
      });
    }
    await this.repository.update(delivery.id, {
      onHold: hold.onHold,
      holdReason: hold.onHold ? hold.reason : null,
    });
  }

  // Takes the delivery back its last step with its shipment, refused when it moved since requireUndoable checked it
  async undoStep(delivery: OutboundDelivery, action: OutboundDeliveryUndoAction): Promise<SuccessResponseDto> {
    const step = OUTBOUND_DELIVERY_UNDO_STEPS[delivery.status];
    if (!step) throw new ConflictException(UNDO_REFUSED[action]);
    const patch: Partial<NewOutboundDelivery> = { status: step.to };
    const shipmentStatus = delivery.shipmentStatus ? SHIPMENT_UNDO_STEPS[delivery.shipmentStatus] : undefined;
    if (shipmentStatus) patch.shipmentStatus = shipmentStatus;
    if (!(await this.repository.updateInState(delivery.id, delivery, patch))) {
      throw new ConflictException(UNDO_REFUSED[action]);
    }
    this.logger.log(`Delivery ${delivery.deliveryNumber} undone ${delivery.status} -> ${step.to}`);
    return {
      success: true,
      message:
        action === OutboundDeliveryActionValues.UNDO_PICK_LIST
          ? `${delivery.deliveryNumber} is back to Waiting.`
          : `Packing of ${delivery.deliveryNumber} reopened.`,
    };
  }

  // Calls off a delivery that has not left, in the caller's transaction; the caller has freed its stock
  async cancel(delivery: OutboundDelivery): Promise<void> {
    if (!OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status)) {
      throw new ConflictException({
        label: 'Already Left',
        detail: `${delivery.deliveryNumber} has left the site; take it back instead.`,
      });
    }
    await this.repository.update(delivery.id, {
      status: OutboundDeliveryStatusValues.CANCELLED,
      cancelledAt: new Date(),
      shipmentStatus: delivery.shipmentStatus ? DeliveryShipmentStatusValues.CANCELLED : null,
      onHold: false,
      holdReason: null,
    });
    this.logger.log(`Delivery ${delivery.deliveryNumber} cancelled`);
  }

  // Brings a waiting delivery's lines to the quantities given, keyed by line, in the caller's transaction: a line at
  // nothing leaves it, and a delivery left with nothing is cancelled. Refused once packing started. Answers whether the
  // delivery still carries anything
  async followQuantities(delivery: OutboundDelivery, quantities: Map<string, number>): Promise<boolean> {
    if (delivery.status !== OutboundDeliveryStatusValues.WAITING) {
      throw new ConflictException({
        label: 'Delivery Being Packed',
        detail: `${delivery.deliveryNumber} is being packed; change what it carries once it has left.`,
      });
    }
    const items = await this.repository.findItemRows(delivery.id);
    const gone: string[] = [];
    for (const item of items) {
      const quantity = quantities.get(item.id);
      if (quantity === undefined || new Decimal(quantity).eq(item.quantity)) continue;
      if (quantity <= 0) gone.push(item.id);
      else await this.repository.updateItem(item.id, { quantity, allocatedQuantity: 0, fulfilledQuantity: 0 });
    }
    await this.repository.deleteItems(gone);
    if (gone.length < items.length) return true;
    await this.cancel(delivery);
    return false;
  }

  // Marks a delivery taken back after it left, in the caller's transaction
  async markReversed(delivery: OutboundDelivery): Promise<void> {
    await this.repository.update(delivery.id, { reversedAt: new Date() });
    this.logger.log(`Delivery ${delivery.deliveryNumber} taken back`);
  }

  // Returns a delivery with its lines, the order or PO each is for, and the order a sale carries
  async findById(id: string): Promise<OutboundDeliveryDetailDto> {
    const delivery = await this.requireDelivery(id);
    const [items, sale] = await Promise.all([
      this.repository.findItemRows(delivery.id),
      this.repository.findSaleOrder(delivery.id),
    ]);
    return OutboundDeliveryDetailDto.fromDetail(delivery, items, sale);
  }

  // Returns a page of the site's deliveries for its table
  async findForTable(state: TableState): Promise<{ result: OutboundDeliveryTableRowDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, OutboundDeliveriesDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, OutboundDeliveriesDomainService.SEARCH_FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, OutboundDeliveriesDomainService.FILTER_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findTablePage({
      where: and(filterWhere, searchWhere) || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [desc(outboundDeliveries.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(OutboundDeliveryTableRowDto.fromRow), count };
  }

  // Counts the site's deliveries per tab
  async findCounts(): Promise<OutboundDeliveryCountsDto> {
    return OutboundDeliveryCountsDto.from(await this.repository.countByStatus());
  }

  // Loads a delivery's row, throwing when it is out of reach
  findRowOrThrow(id: string): Promise<OutboundDelivery> {
    return this.requireDelivery(id);
  }

  // Shapes a delivery's row as its list reads it
  toDto(delivery: OutboundDelivery): OutboundDeliveryDto {
    return OutboundDeliveryDto.from(delivery);
  }

  // Every line of a delivery with the order or PO it is for
  findItemRows(deliveryId: string): Promise<OutboundDeliveryItemRow[]> {
    return this.repository.findItemRows(deliveryId);
  }

  // What a delivery to another of our sites moves and bills by
  async findTransferTermsOrThrow(deliveryId: string): Promise<OutboundDeliveryTransferTerms> {
    const terms = await this.repository.findTransferTerms(deliveryId);
    if (!terms) throw new NotFoundException('Delivery transfer terms not found.');
    return terms;
  }

  // The ids of the orders a delivery carries lines of
  findOrderIds(deliveryId: string): Promise<string[]> {
    return this.repository.findOrderIds(deliveryId);
  }

  // The ids of the POs a delivery carries lines of
  findPurchaseOrderIds(deliveryId: string): Promise<string[]> {
    return this.repository.findPurchaseOrderIds(deliveryId);
  }

  // Every delivery carrying lines of an order, first first, with the customer invoice each was billed on
  async findForOrder(orderId: string): Promise<OrderOutboundDeliveryDto[]> {
    return (await this.repository.findForOrder(orderId)).map(OrderOutboundDeliveryDto.from);
  }

  // The rows of every delivery carrying lines of an order, first first
  async findRowsForOrder(orderId: string): Promise<OutboundDelivery[]> {
    return this.repository.findForOrder(orderId);
  }

  // The lines still at the site — on deliveries waiting, packing or packed — for the PO lines given, with their delivery
  findOpenItemsOfPurchaseOrderItems(
    purchaseOrderItemIds: string[],
  ): Promise<{ item: OutboundDeliveryItem; delivery: OutboundDelivery }[]> {
    return this.repository.findOpenItemsOfPurchaseOrderItems(purchaseOrderItemIds);
  }

  // How much of each PO line given is on a delivery that went or may still go
  findDeliveredOrOpenQuantities(purchaseOrderItemIds: string[]): Promise<Map<string, number>> {
    return this.repository.findDeliveredOrOpenQuantities(purchaseOrderItemIds);
  }

  // The delivery a courier booking carried, if one left on it
  findByLogisticsShipmentId(logisticsShipmentId: string): Promise<OutboundDelivery | undefined> {
    return this.repository.findByLogisticsShipmentId(logisticsShipmentId);
  }

  // Returns the delivery when it can take the undo named now, refusing a paused one or one standing anywhere else
  async requireUndoable(id: string, action: OutboundDeliveryUndoAction): Promise<OutboundDelivery> {
    const existing = await this.requireDelivery(id);
    if (existing.onHold) throw onHold(existing);
    if (!deliveryActions(existing).includes(action)) throw new ConflictException(UNDO_REFUSED[action]);
    return existing;
  }

  // A delivery that left and was not taken back yet, refused otherwise
  async findReversibleOrThrow(id: string): Promise<OutboundDelivery> {
    const delivery = await this.requireDelivery(id);
    if (delivery.status !== OutboundDeliveryStatusValues.SHIPPED) {
      throw new ConflictException({
        label: 'Not Left Yet',
        detail: `${delivery.deliveryNumber} is still at the site.`,
      });
    }
    if (delivery.reversedAt !== null) {
      throw new ConflictException({
        label: 'Already Taken Back',
        detail: `Outbound delivery ${delivery.deliveryNumber} was already taken back.`,
      });
    }
    return delivery;
  }

  private async requireDelivery(id: string): Promise<OutboundDelivery> {
    const delivery = await this.repository.findById(id);
    if (!delivery) throw new NotFoundException('Delivery not found.');
    return delivery;
  }
}

const UNDO_REFUSED: Record<OutboundDeliveryUndoAction, { label: string; detail: string }> = {
  [OutboundDeliveryActionValues.UNDO_PICK_LIST]: {
    label: 'Cannot Go Back',
    detail:
      'Only an outbound delivery still being packed goes back to waiting, so reopen its packing first if it is packed.',
  },
  [OutboundDeliveryActionValues.UNDO_PACKING]: {
    label: 'Cannot Reopen Packing',
    detail:
      'Only a packed delivery with no courier booked can be reopened, so cancel its pickup first if one is booked.',
  },
};

// What reaching a status writes besides the status itself: the moment its goods left
function statusPatch(status: OutboundDeliveryStatus): Partial<NewOutboundDelivery> {
  return status === OutboundDeliveryStatusValues.SHIPPED ? { status, goodsIssuedAt: new Date() } : { status };
}

function onHold(delivery: OutboundDelivery): ConflictException {
  return new ConflictException({
    label: 'Delivery On Hold',
    detail: `The order on ${delivery.deliveryNumber} is on hold. Lift its hold first.`,
  });
}

function notWaiting(delivery: OutboundDelivery): ConflictException {
  return new ConflictException({
    label: 'Delivery Being Packed',
    detail: `${delivery.deliveryNumber} is being packed; nothing more joins it.`,
  });
}

// Refuses a step back asked as a plain status change, since only its undo gives back what the step did to stock
function undoOnly(): BadRequestException {
  return new BadRequestException({
    label: 'Status Change Not Allowed',
    detail:
      'Use Back to Waiting or Reopen Packing to take the outbound delivery back, so its stock and packages follow.',
  });
}
