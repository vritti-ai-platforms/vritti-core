import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { LocationsDomainRepository } from '@domain/locations/repositories/locations.repository';
import { OfferingBomDomainRepository } from '@domain/offering-bom/repositories/offering-bom.repository';
import { BEFORE_FULFILLMENT_STATUSES } from '@domain/orders/order-transitions';
import { OrdersDomainRepository, type PickAllocationRow } from '@domain/orders/repositories/orders.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  type InventoryItemLedgerType,
  InventoryItemLedgerTypeValues,
  InventoryItemTypeValues,
  InventoryTrackingValues,
  LocationRoleValues,
  type NewOrderItemQuantAllocation,
  type OrderItemQuantAllocation,
  OrderStatusValues,
  SerialStatusValues,
} from '@/db/schema';
import { inPickOrder, isSerialTracked, planOrderStock } from '../order-stock-plan';

// Stock an order held and gave up without sending it
export interface ReleasedStock {
  allocationId: string;
  inventoryItemId: string;
  quantId: string;
  // In the item's stock unit
  quantity: number;
  serialId: string | null;
}

// The stock an order sets aside, from the moment it is placed until it leaves the store or is freed. It crosses what
// was ordered, what each variant is made of and where that stock sits, so it is composed here rather than inside any
// one of them. Every method runs in the caller's transaction, under the store the order belongs to
@Injectable()
export class OrderAllocationsDomainService {
  private readonly logger = new Logger(OrderAllocationsDomainService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly bomRepository: OfferingBomDomainRepository,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly locationsRepository: LocationsDomainRepository,
  ) {}

  // Sets stock aside for every line that still lacks some: as many of the line as the store's stock covers, from the
  // quants the item's pick strategy takes first. The stock stays on the shelf, held for this order. Safe to repeat —
  // a line already covered is left alone, so a later call only fills what stock has arrived for
  async allocate(orderId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const order = await this.ordersRepository.findById(orderId);
      if (!order) throw new NotFoundException('Order not found.');
      // An order that has left the store, or was cancelled, sets nothing more aside
      if (!BEFORE_FULFILLMENT_STATUSES.includes(order.status)) return;

      const items = await this.ordersRepository.findItemsByOrderId(orderId);
      const open = items
        .filter((item) => item.allocatedQuantity < item.quantity)
        .map((item) => ({ ...item, quantity: item.quantity - item.allocatedQuantity }));
      if (open.length === 0) return;

      const bomLines = await this.bomRepository.findLines([...new Set(open.map((item) => item.offeringVariantId))]);
      const inventoryItemIds = [...new Set(bomLines.map((line) => line.inventoryItemId))];
      const [factors, pickItems, quants] = await Promise.all([
        this.uomConversionsService.resolveFactors(
          bomLines.map((line) => ({ inventoryItemId: line.inventoryItemId, uomId: line.uomId })),
        ),
        this.quantsRepository.findPickItems(inventoryItemIds),
        // Held for this transaction, so two orders placed at once cannot set the same stock aside
        this.quantsRepository.findPickQuants(inventoryItemIds, true),
      ]);

      const pickItemById = new Map(pickItems.map((item) => [item.inventoryItemId, item]));
      // A serial-tracked item has as much to give as it has units free, whatever its quants count on hand
      const serialQuantIds = quants
        .filter((quant) => isSerialTracked(pickItemById.get(quant.inventoryItemId)?.tracking))
        .map((quant) => quant.quantId);
      const freeUnits = await this.quantsRepository.countAvailableSerials(serialQuantIds);
      const stock = quants.map((quant) =>
        serialQuantIds.includes(quant.quantId)
          ? { ...quant, quantity: freeUnits.get(quant.quantId) ?? 0, reservedQuantity: 0 }
          : quant,
      );

      const plan = planOrderStock(
        open,
        bomLines.map((line) => ({
          variantId: line.variantId,
          inventoryItemId: line.inventoryItemId,
          quantity: line.quantity,
          factor: factors.get(line.inventoryItemId, line.uomId),
        })),
        pickItemById,
        stock,
      );

      const alreadyAllocated = new Map(items.map((item) => [item.id, item.allocatedQuantity]));
      let held = 0;
      for (const line of plan) {
        if (line.sendableQuantity === 0) continue;
        await this.ordersRepository.setItemAllocatedQuantity(
          line.itemId,
          (alreadyAllocated.get(line.itemId) ?? 0) + line.sendableQuantity,
        );
        const rows: NewOrderItemQuantAllocation[] = [];
        for (const take of line.takes) {
          await this.quantsRepository.adjustReserved(take.quantId, take.quantity);
          const base = {
            orderId,
            orderItemId: line.itemId,
            inventoryItemId: take.inventoryItemId,
            quantId: take.quantId,
          };
          if (!serialQuantIds.includes(take.quantId)) {
            rows.push({ ...base, quantity: take.quantity });
            continue;
          }
          // One row for each unit, so the order names the exact units set aside for it
          const units = await this.quantsRepository.findAvailableSerials([take.quantId], {
            limit: take.quantity,
            lock: true,
          });
          if (units.length !== take.quantity) {
            throw new ConflictException({
              label: 'Stock Changed',
              detail: 'The stock of a serial-numbered item changed while it was being set aside. Try again.',
            });
          }
          await this.quantsRepository.setSerialStatus(
            units.map((unit) => unit.id),
            SerialStatusValues.RESERVED,
          );
          rows.push(...units.map((unit) => ({ ...base, quantity: 1, serialId: unit.id })));
        }
        await this.ordersRepository.createQuantAllocations(rows);
        held += rows.length;
      }
      if (held > 0) this.logger.log(`Order ${orderId} — stock set aside from ${held} quant(s)`);
    });
  }

  // Packs the stock whoever packs has verified, and marks each line packed for as many as that stock covers. A pick
  // left unverified does not go out: its stock is freed, and so is verified stock a line cannot use because another of
  // its components was not verified. The lines that go out short make the order partially fulfilled when it is handed
  // over. Packaging material goes out with whatever is packed. Given a shipping location, the packed stock moves there
  // to wait for its courier; it stays on hand, held for the order, either way. Refused when nothing was set aside, or
  // nothing verified covers a whole unit. Answers with the unverified picks named as damaged, freed like the rest,
  // for the caller to write off
  async pack(
    orderId: string,
    damagedAllocationIds: string[] = [],
    shippingLocationId?: string,
  ): Promise<ReleasedStock[]> {
    return this.database.runInTransaction(async () => {
      const items = await this.ordersRepository.findItemsByOrderId(orderId);
      if (items.every((item) => item.allocatedQuantity === 0)) {
        throw new BadRequestException({
          label: 'No Stock',
          detail: 'None of the items are in stock at this store. Put the order on hold or cancel it.',
        });
      }

      const rows = await this.ordersRepository.findQuantAllocations(orderId);
      const isGone = (row: OrderItemQuantAllocation) => !!row.packedAt || !!row.issuedAt;
      const held = rows.filter((row) => !isGone(row));
      if (held.length === 0) {
        await this.ordersRepository.fulfilAllocatedItems(orderId);
        return [];
      }
      if (shippingLocationId) await this.requireShippingLocation(shippingLocationId);

      const packed: { row: OrderItemQuantAllocation; quantity: number }[] = [];
      const freedSerialIds: string[] = [];
      const freedRowIds: string[] = [];
      const damaged: ReleasedStock[] = [];
      const free = async (row: OrderItemQuantAllocation, quantity: number) => {
        await this.quantsRepository.adjustReserved(row.quantId, -quantity);
        if (quantity < row.quantity) return;
        freedRowIds.push(row.id);
        if (row.serialId) freedSerialIds.push(row.serialId);
      };

      for (const item of items) {
        const own = rows.filter((row) => row.orderItemId === item.id);
        const ownHeld = own.filter((row) => !isGone(row));
        if (ownHeld.length === 0 || item.allocatedQuantity === 0) continue;

        // What one unit of the line takes of each stock item, read back from what was set aside for the line
        const sum = (list: typeof own) => list.reduce((total, row) => total.plus(row.quantity), new Decimal(0));
        const components = [...new Set(own.map((row) => row.inventoryItemId))].map((inventoryItemId) => {
          const ofItem = own.filter((row) => row.inventoryItemId === inventoryItemId);
          return {
            inventoryItemId,
            perUnit: sum(ofItem).dividedBy(item.allocatedQuantity),
            gone: sum(ofItem.filter(isGone)),
            verified: ofItem.filter((row) => !isGone(row) && row.verifiedAt),
            unverified: ofItem.filter((row) => !isGone(row) && !row.verifiedAt),
          };
        });
        // Whole units only: as many as the least-verified component covers
        const sendable = components.reduce(
          (units, component) =>
            Math.min(
              units,
              component.gone
                .plus(sum(component.verified))
                .dividedBy(component.perUnit)
                .toDecimalPlaces(6)
                .floor()
                .toNumber(),
            ),
          item.allocatedQuantity,
        );

        for (const component of components) {
          let left = component.perUnit.times(sendable).minus(component.gone).toDecimalPlaces(3);
          for (const row of component.verified) {
            const take = Decimal.max(0, Decimal.min(left, row.quantity)).toNumber();
            left = left.minus(take);
            if (take > 0) {
              if (take < row.quantity) await this.ordersRepository.setQuantAllocationQuantity(row.id, take);
              packed.push({ row, quantity: take });
            }
            if (take < row.quantity) await free(row, new Decimal(row.quantity).minus(take).toNumber());
          }
          for (const row of component.unverified) {
            await free(row, row.quantity);
            if (damagedAllocationIds.includes(row.id)) damaged.push(toReleased(row));
          }
        }
        await this.ordersRepository.setItemAllocatedQuantity(item.id, sendable);
      }

      if (packed.length === 0) {
        throw new BadRequestException({
          label: 'Picks Not Verified',
          detail: 'Nothing verified covers a whole item of the order yet. Verify the picks that go out first.',
        });
      }
      // Packaging is not checked pick by pick: what was added goes out with the order
      packed.push(...held.filter((row) => !row.orderItemId).map((row) => ({ row, quantity: row.quantity })));

      const packedAt = new Date();
      const moved: { inventoryItemId: string; quantity: number }[] = [];
      for (const { row, quantity } of packed) {
        const quantId = shippingLocationId
          ? await this.moveToLocation(orderId, row, quantity, shippingLocationId)
          : row.quantId;
        if (quantId !== row.quantId) moved.push({ inventoryItemId: row.inventoryItemId, quantity });
        await this.ordersRepository.packQuantAllocation(row.id, quantId, packedAt);
      }

      await this.quantsRepository.setSerialStatus(freedSerialIds, SerialStatusValues.AVAILABLE);
      await this.ordersRepository.deleteQuantAllocationsByIds(freedRowIds);
      await this.ordersRepository.fulfilAllocatedItems(orderId);
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.TRANSFER_OUT, moved, -1);
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.TRANSFER_IN, moved, 1);
      this.logger.log(
        `Order ${orderId} packed — ${packed.length} pick(s) packed, ${moved.length} moved to shipping, ${freedRowIds.length} unverified freed`,
      );
      return damaged;
    });
  }

  // Takes the order's packed stock out of stock, as the order leaves the store. Safe to repeat: stock already taken
  // is left alone
  async deduct(orderId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = await this.ordersRepository.findQuantAllocations(orderId);
      const packed = rows.filter((row) => row.packedAt && !row.issuedAt);
      if (packed.length === 0) return;

      for (const row of packed) {
        await this.quantsService.adjustQuantScoped(row.quantId, {
          tracking: InventoryTrackingValues.QUANTITY,
          delta: -row.quantity,
        });
        await this.quantsRepository.adjustReserved(row.quantId, -row.quantity);
      }
      await this.quantsRepository.setSerialStatus(
        packed.flatMap((row) => (row.serialId ? [row.serialId] : [])),
        SerialStatusValues.CONSUMED,
      );
      await this.ordersRepository.markQuantAllocationsIssued(orderId, new Date());
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.ORDER_DEDUCT, packed, -1);
      this.logger.log(`Order ${orderId} handed over — ${packed.length} pick(s) taken out of stock`);
    });
  }

  // Gives up everything set aside for the order: stock held or packed is freed where it sits — packed stock stays in
  // its shipping location until it is moved back — and stock already taken out goes back into the quant it left
  async release(orderId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = await this.ordersRepository.findQuantAllocations(orderId);
      const issued = rows.filter((row) => row.issuedAt);
      for (const row of rows) {
        if (!row.issuedAt) {
          await this.quantsRepository.adjustReserved(row.quantId, -row.quantity);
          continue;
        }
        await this.quantsService.adjustQuantScoped(row.quantId, {
          tracking: InventoryTrackingValues.QUANTITY,
          delta: row.quantity,
        });
      }
      // Every unit the order held or took is free again
      await this.quantsRepository.setSerialStatus(
        rows.flatMap((row) => (row.serialId ? [row.serialId] : [])),
        SerialStatusValues.AVAILABLE,
      );
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.ORDER_CANCEL, issued, 1);
      await this.ordersRepository.deleteQuantAllocations(orderId);
      await this.ordersRepository.resetItemsStock(orderId);
      if (rows.length > 0) {
        this.logger.log(
          `Order ${orderId} — ${rows.length - issued.length} held allocation(s) freed, ${issued.length} returned to stock`,
        );
      }
    });
  }

  // Moves one allocation that is still only held to other stock of the same item: another quant with enough free, or
  // for a serial-tracked item another free unit. What was held before is freed, and answered with so the caller can
  // write it off when it is damaged; nothing is answered when the pick did not move
  async change(
    orderId: string,
    allocationId: string,
    target: { quantId: string; serialId?: string },
  ): Promise<ReleasedStock | undefined> {
    return this.database.runInTransaction(async () => {
      const order = await this.ordersRepository.findById(orderId);
      if (!order) throw new NotFoundException('Order not found.');
      const row = await this.ordersRepository.findQuantAllocationForUpdate(orderId, allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the order.');
      if (row.packedAt || row.issuedAt || !BEFORE_FULFILLMENT_STATUSES.includes(order.status)) {
        throw new BadRequestException({
          label: 'Already Packed',
          detail: 'This stock is packed, so where it is picked from can no longer change.',
        });
      }

      const quant = await this.quantsRepository.findQuantForUpdate(target.quantId);
      if (!quant || quant.inventoryItemId !== row.inventoryItemId) {
        throw new BadRequestException({
          label: 'Wrong Stock',
          detail: 'Choose stock of the same item at this store.',
          errors: [{ field: 'target', message: 'Not stock of this item' }],
        });
      }

      if (row.serialId) {
        const unit = target.serialId ? await this.quantsRepository.findSerialForUpdate(target.serialId) : undefined;
        if (
          !unit ||
          unit.inventoryItemQuantId !== quant.id ||
          unit.inventoryItemId !== row.inventoryItemId ||
          unit.status !== SerialStatusValues.AVAILABLE
        ) {
          throw new ConflictException({
            label: 'Unit Not Available',
            detail: 'That serial number is no longer free. Choose another.',
            errors: [{ field: 'target', message: 'Serial number not available' }],
          });
        }
        await this.quantsRepository.setSerialStatus([row.serialId], SerialStatusValues.AVAILABLE);
        await this.quantsRepository.setSerialStatus([unit.id], SerialStatusValues.RESERVED);
      } else {
        if (quant.id === row.quantId) return undefined;
        if (new Decimal(quant.quantity).minus(quant.reservedQuantity).lessThan(row.quantity)) {
          throw new ConflictException({
            label: 'Not Enough Stock',
            detail: 'That location no longer has enough free stock. Choose another.',
            errors: [{ field: 'target', message: 'Not enough free stock' }],
          });
        }
      }

      await this.quantsRepository.adjustReserved(row.quantId, -row.quantity);
      await this.quantsRepository.adjustReserved(quant.id, row.quantity);
      await this.ordersRepository.moveQuantAllocation(
        row.id,
        quant.id,
        row.serialId ? (target.serialId ?? null) : null,
      );
      this.logger.log(`Order ${orderId} — allocation ${row.id} moved to quant ${quant.id}`);
      return toReleased(row);
    });
  }

  // Marks one pick of the order checked by whoever packs. A scanned code is matched against the picks still to check:
  // a serial number names its unit, a lot number or SKU the first pick of that lot or item. A pick named directly is
  // taken on the packer's word, which a serial-numbered unit does not allow — its number has to be read
  async verify(orderId: string, by: { code?: string; allocationId?: string }): Promise<void> {
    return this.database.runInTransaction(async () => {
      const order = await this.ordersRepository.findById(orderId);
      if (!order) throw new NotFoundException('Order not found.');
      if (order.status !== OrderStatusValues.PACKING_IN_PROGRESS) {
        throw new BadRequestException({
          label: 'Not Being Packed',
          detail: 'Picks are verified while the order is being packed.',
        });
      }
      // Packaging is not checked pick by pick, so a scan never lands on it
      const held = (await this.ordersRepository.findPickAllocations(orderId)).filter(
        (row) => row.orderItemId && !row.packedAt && !row.issuedAt,
      );

      const code = by.code?.trim();
      const row = code ? matchScannedPick(held, code) : held.find((pick) => pick.id === by.allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the order.');
      if (!code && row.serialId) {
        throw new BadRequestException({
          label: 'Serial Number Needed',
          detail: 'Scan or enter the serial number of the unit to verify it.',
        });
      }
      if (row.verifiedAt) return;
      await this.ordersRepository.setQuantAllocationVerified(row.id, new Date());
      this.logger.log(`Order ${orderId} — allocation ${row.id} verified`);
    });
  }

  // Takes back the check of one pick that is still on the shelf
  async unverify(orderId: string, allocationId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const row = await this.ordersRepository.findQuantAllocationForUpdate(orderId, allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the order.');
      if (row.packedAt || row.issuedAt) {
        throw new BadRequestException({
          label: 'Already Packed',
          detail: 'This stock is packed, so its check can no longer be taken back.',
        });
      }
      if (!row.verifiedAt) return;
      await this.ordersRepository.setQuantAllocationVerified(row.id, null);
      this.logger.log(`Order ${orderId} — allocation ${row.id} no longer verified`);
    });
  }

  // Holds packaging material for the order: so much of one packaging item, from the quants its pick strategy takes
  // first. It goes out with the order when it is packed
  async addPackaging(orderId: string, inventoryItemId: string, quantity: number): Promise<void> {
    return this.database.runInTransaction(async () => {
      const order = await this.ordersRepository.findById(orderId);
      if (!order) throw new NotFoundException('Order not found.');
      if (order.status !== OrderStatusValues.PACKING_IN_PROGRESS) {
        throw new BadRequestException({
          label: 'Not Being Packed',
          detail: 'Packaging is added while the order is being packed.',
        });
      }

      const [pickItem] = await this.quantsRepository.findPickItems([inventoryItemId]);
      if (!pickItem) throw new NotFoundException('Inventory item not found.');
      if (pickItem.type !== InventoryItemTypeValues.PACKAGING || isSerialTracked(pickItem.tracking)) {
        throw new BadRequestException({
          label: 'Not Packaging',
          detail: 'Choose an item of type Packaging that is not tracked by serial number.',
          errors: [{ field: 'inventoryItemId', message: 'Not a packaging item' }],
        });
      }

      // Held for this transaction, so two orders cannot take the same packaging
      const quants = inPickOrder(
        await this.quantsRepository.findPickQuants([inventoryItemId], true),
        pickItem.pickStrategy,
      );
      let left = new Decimal(quantity);
      const rows: NewOrderItemQuantAllocation[] = [];
      for (const quant of quants) {
        if (left.lessThanOrEqualTo(0)) break;
        const taken = Decimal.min(left, new Decimal(quant.quantity).minus(quant.reservedQuantity));
        if (taken.lessThanOrEqualTo(0)) continue;
        left = left.minus(taken);
        rows.push({ orderId, inventoryItemId, quantId: quant.quantId, quantity: taken.toNumber() });
      }
      if (left.greaterThan(0)) {
        throw new ConflictException({
          label: 'Not Enough Stock',
          detail: `This store has ${new Decimal(quantity).minus(left).toNumber()} free of this packaging item. Lower the quantity or choose another.`,
          errors: [{ field: 'quantity', message: 'Not enough free stock' }],
        });
      }

      for (const row of rows) await this.quantsRepository.adjustReserved(row.quantId, row.quantity);
      await this.ordersRepository.createQuantAllocations(rows);
      this.logger.log(`Order ${orderId} — packaging ${inventoryItemId} x${quantity} held from ${rows.length} quant(s)`);
    });
  }

  // Gives up packaging material held for the order that is not packed yet
  async removePackaging(orderId: string, allocationId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const row = await this.ordersRepository.findQuantAllocationForUpdate(orderId, allocationId);
      if (!row || row.orderItemId) throw new NotFoundException('This packaging is no longer held for the order.');
      if (row.packedAt || row.issuedAt) {
        throw new BadRequestException({
          label: 'Already Packed',
          detail: 'This packaging is packed with the order, so it can no longer be removed.',
        });
      }
      await this.quantsRepository.adjustReserved(row.quantId, -row.quantity);
      await this.ordersRepository.deleteQuantAllocationsByIds([row.id]);
      this.logger.log(`Order ${orderId} — packaging ${row.id} removed`);
    });
  }

  // Moves so much of an allocation's stock to a shipping location, keeping its lot and cost, still held for the
  // order. Answers with the quant the stock now sits in
  private async moveToLocation(
    orderId: string,
    row: OrderItemQuantAllocation,
    quantity: number,
    locationId: string,
  ): Promise<string> {
    const source = await this.quantsRepository.findQuantForUpdate(row.quantId);
    if (!source) throw new NotFoundException('The stock set aside for this order was not found.');
    if (source.locationId === locationId) return source.id;

    await this.quantsService.adjustQuantScoped(source.id, {
      tracking: InventoryTrackingValues.QUANTITY,
      delta: -quantity,
    });
    await this.quantsRepository.adjustReserved(source.id, -quantity);
    // Created as plain quantity: the units of a serial-tracked item move with their stock instead of being made anew
    const { quant } = await this.quantsService.createQuantScoped({
      inventoryItemId: row.inventoryItemId,
      locationId,
      tracking: InventoryTrackingValues.QUANTITY,
      quantity,
      unitCost: source.unitCost,
      lotId: source.lotId,
      costCurrency: source.costCurrency ?? undefined,
      sourceType: CostSourceTypeValues.STOCK_TRANSFER,
      sourceId: orderId,
    });
    await this.quantsRepository.adjustReserved(quant.id, quantity);
    if (row.serialId) await this.quantsRepository.moveSerials([row.serialId], quant.id);
    return quant.id;
  }

  // A location packed orders may wait in: an active one whose role is shipping, at the store in context
  private async requireShippingLocation(locationId: string): Promise<void> {
    const location = await this.locationsRepository.findById(locationId);
    if (!location || !location.isActive || location.locationRole !== LocationRoleValues.SHIPPING) {
      throw new BadRequestException({
        label: 'Not A Shipping Location',
        detail: 'Choose an active location whose role is Shipping Area.',
        errors: [{ field: 'shippingLocationId', message: 'Not a shipping location' }],
      });
    }
  }

  // One ledger entry per stock item, for the total the order moved on or off the shelf
  private async writeLedger(
    orderId: string,
    type: InventoryItemLedgerType,
    moves: { inventoryItemId: string; quantity: number }[],
    sign: 1 | -1,
  ): Promise<void> {
    const totals = new Map<string, Decimal>();
    for (const move of moves) {
      totals.set(move.inventoryItemId, (totals.get(move.inventoryItemId) ?? new Decimal(0)).plus(move.quantity));
    }
    for (const [inventoryItemId, total] of totals) {
      await this.ledgerService.createEntry({
        inventoryItemId,
        type,
        quantity: total.times(sign).toNumber(),
        referenceType: InventoryItemLedgerReferenceTypeValues.ORDER,
        referenceId: orderId,
      });
    }
  }
}

function toReleased(row: OrderItemQuantAllocation): ReleasedStock {
  return {
    allocationId: row.id,
    inventoryItemId: row.inventoryItemId,
    quantId: row.quantId,
    quantity: row.quantity,
    serialId: row.serialId,
  };
}

// The pick a scanned code stands for. Scanners differ in letter case, so the match ignores it. A pick already
// verified is passed over for one still to check, so scanning the same lot twice checks two picks of it
function matchScannedPick(held: PickAllocationRow[], code: string): PickAllocationRow {
  const scanned = code.toLowerCase();
  const same = (value: string | null) => value?.toLowerCase() === scanned;
  const matches = [
    ...held.filter((pick) => same(pick.serialNumber)),
    ...held.filter((pick) => !pick.serialId && same(pick.lotNumber)),
    ...held.filter((pick) => !pick.serialId && same(pick.inventoryItemSku)),
  ];
  const match = matches.find((pick) => !pick.verifiedAt) ?? matches[0];
  if (match) return match;

  // The item's own code proves which item it is, not which unit
  if (held.some((pick) => pick.serialId && same(pick.inventoryItemSku))) {
    throw new BadRequestException({
      label: 'Serial Number Needed',
      detail: 'This item is tracked by serial number. Scan the serial number on the unit instead.',
      errors: [{ field: 'code', message: 'Scan the serial number on the unit' }],
    });
  }
  throw new BadRequestException({
    label: 'Not on This Pick List',
    detail: `Nothing set aside for this order matches "${code}". Check the item, lot or serial number.`,
    errors: [{ field: 'code', message: 'Not on this pick list' }],
  });
}
