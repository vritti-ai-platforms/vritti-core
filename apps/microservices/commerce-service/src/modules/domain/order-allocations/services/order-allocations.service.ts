import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import {
  InventoryItemQuantsDomainRepository,
  type PickItemRow,
  type PickQuantRow,
} from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { LocationsDomainRepository } from '@domain/locations/repositories/locations.repository';
import { BEFORE_FULFILLMENT_STATUSES } from '@domain/orders/order-transitions';
import { OrdersDomainRepository, type PickAllocationRow } from '@domain/orders/repositories/orders.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import {
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  type InventoryItemLedgerType,
  InventoryItemLedgerTypeValues,
  type InventoryItemQuant,
  InventoryItemTypeValues,
  InventoryTrackingValues,
  type Location,
  type LocationRole,
  LocationRoleValues,
  type NewOrderItemQuantAllocation,
  type OrderItemQuantAllocation,
  OrderStatusValues,
  SerialStatusValues,
} from '@/db/schema';
import { inPickOrder, isSerialTracked, planOrderStock, type StockTake } from '../order-stock-plan';

// Stock an order held and gave up without sending it
export interface ReleasedStock {
  allocationId: string;
  inventoryItemId: string;
  quantId: string;
  // In the item's stock unit
  quantity: number;
  serialId: string | null;
}

export interface OrderPackingState {
  openSequence: number | undefined;
  packed: Map<string, number>;
}

export interface PackOutcome {
  damaged: ReleasedStock[];
  trims: { allocationId: string; keep: number }[];
  packed: { allocationId: string; quantity: number }[];
}

export interface AreaPart {
  allocationId: string;
  locationId: string;
  quantity: number;
}

export interface AreaRow {
  allocationId: string;
  locationId: string;
  rowId: string;
}

export interface PickToPack {
  allocationId: string;
  orderItemId: string;
  quantity: number;
  completes: boolean;
}

export interface MaterialStockPlan {
  inventoryItemId: string;
  takes: StockTake[];
}

export interface PickedMaterialStockPlan extends MaterialStockPlan {
  quantity: number;
}

export type MaterialRestock = { to: 'origin' } | { to: 'location'; locationId: string } | { to: 'waste' };

const RESTOCK_ROLES: readonly LocationRole[] = [LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE];

// The stock an order sets aside, from the moment it is placed until it leaves the store or is freed. It crosses what
// was ordered, what each line is made of and where that stock sits, so it is composed here rather than inside any
// one of them. Every method runs in the caller's transaction, under the store the order belongs to
@Injectable()
export class OrderAllocationsDomainService {
  private readonly logger = new Logger(OrderAllocationsDomainService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersRepository: OrdersDomainRepository,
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
        .map((item) => ({
          ...item,
          quantity: new Decimal(item.quantity).minus(item.shippedQuantity).minus(item.allocatedQuantity).toNumber(),
        }))
        .filter((item) => item.quantity > 0);
      if (open.length === 0) return;

      const components = await this.ordersRepository.findItemComponentsByOrderId(orderId);
      const inventoryItemIds = [...new Set(components.map((component) => component.inventoryItemId))];
      const [factors, pickItems, quants] = await Promise.all([
        this.uomConversionsService.resolveFactors(
          components.map((component) => ({ inventoryItemId: component.inventoryItemId, uomId: component.uomId })),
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
        components.map((component) => ({
          orderItemId: component.orderItemId,
          inventoryItemId: component.inventoryItemId,
          quantity: component.quantity,
          factor: factors.get(component.inventoryItemId, component.uomId),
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
          new Decimal(alreadyAllocated.get(line.itemId) ?? 0).plus(line.sendableQuantity).toNumber(),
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
  // over. Packaging added to the whole order goes out with whatever is packed; package material left stock as it went
  // into its package, so it is neither moved nor held again here. Given a shipping location, the packed stock moves there
  // to wait for its courier; it stays on hand, held for the order, either way. Refused when nothing was set aside, or
  // nothing verified covers a whole unit. Answers with what it packed, and with the unverified picks named as damaged,
  // freed like the rest, for the caller to write off
  async pack(
    orderId: string,
    damagedAllocationIds: string[] = [],
    shippingLocationId?: string,
    packages?: OrderPackingState,
  ): Promise<PackOutcome> {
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
        return { damaged: [], trims: [], packed: [] };
      }
      if (packages?.openSequence !== undefined) {
        throw new BadRequestException({
          label: 'Package Open',
          detail: `Seal or delete Package ${packages.openSequence} first.`,
        });
      }
      if (shippingLocationId) await this.requireShippingLocation(shippingLocationId);

      // With packages a row counts as checked for what went into them; without, all of a verified row
      const inPackages = packages?.packed;
      const checkedOf = (row: OrderItemQuantAllocation) =>
        inPackages ? new Decimal(inPackages.get(row.id) ?? 0) : new Decimal(row.verifiedAt ? row.quantity : 0);
      const isChecked = (row: OrderItemQuantAllocation) =>
        inPackages ? checkedOf(row).greaterThan(0) : !!row.verifiedAt;

      const packed: { row: OrderItemQuantAllocation; quantity: number }[] = [];
      const freedSerialIds: string[] = [];
      const freedRowIds: string[] = [];
      const damaged: ReleasedStock[] = [];
      const trims: PackOutcome['trims'] = [];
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
        const sumChecked = (list: typeof own) =>
          list.reduce((total, row) => total.plus(checkedOf(row)), new Decimal(0));
        const components = [...new Set(own.map((row) => row.inventoryItemId))].map((inventoryItemId) => {
          const ofItem = own.filter((row) => row.inventoryItemId === inventoryItemId);
          return {
            inventoryItemId,
            perUnit: sum(ofItem).dividedBy(item.allocatedQuantity),
            gone: sum(ofItem.filter(isGone)),
            verified: ofItem.filter((row) => !isGone(row) && isChecked(row)),
            unverified: ofItem.filter((row) => !isGone(row) && !isChecked(row)),
          };
        });
        // Whole units only: as many as the least-verified component covers
        const sendable = components.reduce(
          (units, component) =>
            Math.min(
              units,
              component.gone
                .plus(sumChecked(component.verified))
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
            const checked = checkedOf(row);
            const take = Decimal.max(0, Decimal.min(left, checked)).toNumber();
            left = left.minus(take);
            if (take > 0) {
              if (take < row.quantity) await this.ordersRepository.setQuantAllocationQuantity(row.id, take);
              packed.push({ row, quantity: take });
            }
            if (take < row.quantity) await free(row, new Decimal(row.quantity).minus(take).toNumber());
            // A package keeps no more of a row than goes out; a row freed whole takes its package rows with it
            if (inPackages && take > 0 && checked.greaterThan(take)) trims.push({ allocationId: row.id, keep: take });
            // Only the part of a row never put in a package can be damaged
            const unchecked = new Decimal(row.quantity).minus(checked);
            if (unchecked.greaterThan(0) && damagedAllocationIds.includes(row.id)) {
              damaged.push({ ...toReleased(row), quantity: unchecked.toNumber() });
            }
          }
          for (const row of component.unverified) {
            await free(row, row.quantity);
            if (damagedAllocationIds.includes(row.id)) damaged.push(toReleased(row));
          }
        }
        await this.ordersRepository.setItemAllocatedQuantity(item.id, sendable);
      }

      if (packed.length === 0) {
        throw new BadRequestException(
          inPackages
            ? {
                label: 'Nothing Packed',
                detail:
                  'Nothing in the packages covers a whole item of the order yet. Pack the items that go out first.',
              }
            : {
                label: 'Picks Not Verified',
                detail: 'Nothing verified covers a whole item of the order yet. Verify the picks that go out first.',
              },
        );
      }
      // Packaging added to the whole order is not checked pick by pick: it goes out with the order. Package material
      // is issued already, so it is not among the held rows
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
      return {
        damaged,
        trims,
        packed: packed.map(({ row, quantity }) => ({ allocationId: row.id, quantity })),
      };
    });
  }

  // Moves packed stock to the shipping areas its packages wait in. Each allocation keeps its own row for the first
  // area it goes to and gets a copy for every other one, so each row sits in one area; the parts of an allocation
  // must add up to all of it. Answers with the row each allocation's part in each area now is
  async moveToAreas(orderId: string, parts: AreaPart[]): Promise<AreaRow[]> {
    return this.database.runInTransaction(async () => {
      const rows = await this.ordersRepository.findQuantAllocations(orderId);
      const areasOf = new Map<string, Map<string, Decimal>>();
      for (const part of parts) {
        const areas = areasOf.get(part.allocationId) ?? new Map<string, Decimal>();
        areas.set(part.locationId, (areas.get(part.locationId) ?? new Decimal(0)).plus(part.quantity));
        areasOf.set(part.allocationId, areas);
      }

      const placed: AreaRow[] = [];
      const moved = new Map<string, { inventoryItemId: string; quantity: number }[]>();
      for (const [allocationId, areas] of areasOf) {
        const row = rows.find((candidate) => candidate.id === allocationId);
        if (!row || !row.packedAt || row.issuedAt) {
          throw new NotFoundException('The packed stock of this order changed while it was being moved. Try again.');
        }
        const total = [...areas.values()].reduce((sum, quantity) => sum.plus(quantity), new Decimal(0));
        if (!total.equals(row.quantity) || (row.serialId && areas.size > 1)) {
          throw new ConflictException({
            label: 'Packages Changed',
            detail: 'What the packages hold no longer matches the packed stock. Check the packages and try again.',
          });
        }

        let first = true;
        for (const [locationId, quantity] of areas) {
          const quantId = await this.moveToLocation(orderId, row, quantity.toNumber(), locationId);
          if (quantId !== row.quantId) {
            const into = moved.get(locationId) ?? [];
            into.push({ inventoryItemId: row.inventoryItemId, quantity: quantity.toNumber() });
            moved.set(locationId, into);
          }
          if (first) {
            if (areas.size > 1) await this.ordersRepository.setQuantAllocationQuantity(row.id, quantity.toNumber());
            await this.ordersRepository.packQuantAllocation(row.id, quantId, row.packedAt);
            placed.push({ allocationId, locationId, rowId: row.id });
            first = false;
            continue;
          }
          const [copy] = await this.ordersRepository.createQuantAllocations([
            {
              orderId,
              orderItemId: row.orderItemId,
              inventoryItemId: row.inventoryItemId,
              quantId,
              serialId: row.serialId,
              quantity: quantity.toNumber(),
              verifiedAt: row.verifiedAt,
              packedAt: row.packedAt,
            },
          ]);
          placed.push({ allocationId, locationId, rowId: copy.id });
        }
      }

      // One entry per item for all it left its shelves, one per item for what each area took in
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.TRANSFER_OUT, [...moved.values()].flat(), -1);
      for (const into of moved.values()) {
        await this.writeLedger(orderId, InventoryItemLedgerTypeValues.TRANSFER_IN, into, 1);
      }
      this.logger.log(
        `Order ${orderId} — packed stock of ${areasOf.size} pick(s) moved to ${moved.size} shipping area(s)`,
      );
      return placed;
    });
  }

  // Unpacks the order's packed stock, still held for it, where it waits or moved to the location named
  async unpack(orderId: string, locationId?: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = await this.ordersRepository.findQuantAllocations(orderId);
      const packed = rows.filter((row) => row.packedAt && !row.issuedAt);
      const moved: { inventoryItemId: string; quantity: number }[] = [];
      for (const row of packed) {
        const quantId = locationId ? await this.moveToLocation(orderId, row, row.quantity, locationId) : row.quantId;
        if (quantId !== row.quantId) moved.push({ inventoryItemId: row.inventoryItemId, quantity: row.quantity });
        await this.ordersRepository.unpackQuantAllocation(row.id, quantId);
      }

      await this.ordersRepository.unfulfilItems(orderId);
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.TRANSFER_OUT, moved, -1);
      await this.writeLedger(orderId, InventoryItemLedgerTypeValues.TRANSFER_IN, moved, 1);
      this.logger.log(`Order ${orderId} unpacked — ${packed.length} pick(s) no longer packed, ${moved.length} moved`);
    });
  }

  // Takes the order's packed stock out of stock, as the order leaves the store. Safe to repeat: stock already taken
  // is left alone, which includes package material, issued as it went into its package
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
  // its shipping location until it is moved back — and stock already taken out goes back into the quant it left.
  // Package material is not touched: the caller returns it first, where each material's choice sends it
  async release(orderId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = (await this.ordersRepository.findQuantAllocations(orderId)).filter(
        (row) => !row.orderPackageInventoryItemId,
      );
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
      // Only the rows given up here: material rows left behind keep their package from being deleted
      await this.ordersRepository.deleteQuantAllocationsByIds(rows.map((row) => row.id));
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
    packedIn?: number,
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
      if (packedIn !== undefined) {
        throw new BadRequestException({
          label: 'Packed in a Package',
          detail: `This stock is in Package ${packedIn}. Take it out of the package before picking it from elsewhere.`,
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

      const pickItem = await this.requirePackagingItem(inventoryItemId);
      const rows: NewOrderItemQuantAllocation[] = (await this.takePackagingStock(pickItem, quantity)).map((take) => ({
        orderId,
        inventoryItemId,
        quantId: take.quantId,
        quantity: take.quantity,
      }));

      for (const row of rows) await this.quantsRepository.adjustReserved(row.quantId, row.quantity);
      await this.ordersRepository.createQuantAllocations(rows);
      this.logger.log(`Order ${orderId} — packaging ${inventoryItemId} x${quantity} held from ${rows.length} quant(s)`);
    });
  }

  // Takes the stock picked for one material row of a package out of stock at once, recording each part as issued from
  // the quant it left, so a later return knows where it came from
  async issueMaterialStock(orderId: string, materialId: string, takes: StockTake[]): Promise<void> {
    for (const take of takes) {
      await this.quantsService.adjustQuantScoped(take.quantId, {
        tracking: InventoryTrackingValues.QUANTITY,
        delta: -take.quantity,
      });
    }
    const issuedAt = new Date();
    await this.ordersRepository.createQuantAllocations(
      takes.map((take) => ({
        orderId,
        inventoryItemId: take.inventoryItemId,
        quantId: take.quantId,
        quantity: take.quantity,
        orderPackageInventoryItemId: materialId,
        packedAt: issuedAt,
        issuedAt,
      })),
    );
    await this.writeLedger(orderId, InventoryItemLedgerTypeValues.ORDER_DEDUCT, takes, -1);
  }

  // Gives back so much of the stock issued for package material, latest issued first, or all of it when no quantity is
  // named: into a storage location, or into the quant each part left. Wasted material goes back into its quant too,
  // and is answered with, part by part, so the caller can write it off as damage
  async returnMaterialStock(
    orderId: string,
    materialIds: string[],
    restock: MaterialRestock,
    quantity?: Decimal,
  ): Promise<ReleasedStock[]> {
    const rows = await this.ordersRepository.findMaterialAllocationsForUpdate(materialIds);
    let left = quantity ?? rows.reduce((total, row) => total.plus(row.quantity), new Decimal(0));
    const emptied: string[] = [];
    const returned: { inventoryItemId: string; quantity: number }[] = [];
    const wasted: ReleasedStock[] = [];
    for (const row of rows) {
      if (left.lessThanOrEqualTo(0)) break;
      const part = Decimal.min(left, row.quantity);
      left = left.minus(part);
      await this.restockMaterial(orderId, row, part.toNumber(), restock.to === 'location' ? restock.locationId : null);
      returned.push({ inventoryItemId: row.inventoryItemId, quantity: part.toNumber() });
      if (restock.to === 'waste') wasted.push({ ...toReleased(row), quantity: part.toNumber() });
      if (part.equals(row.quantity)) emptied.push(row.id);
      else
        await this.ordersRepository.setQuantAllocationQuantity(
          row.id,
          new Decimal(row.quantity).minus(part).toNumber(),
        );
    }
    await this.ordersRepository.deleteQuantAllocationsByIds(emptied);
    await this.writeLedger(orderId, InventoryItemLedgerTypeValues.ORDER_CANCEL, returned, 1);
    return wasted;
  }

  // Returns the item when it can be packaging material: of type Packaging and not tracked by serial number
  async requirePackagingItem(inventoryItemId: string): Promise<PickItemRow> {
    const [pickItem] = await this.quantsRepository.findPickItems([inventoryItemId]);
    if (!pickItem) throw new NotFoundException('Inventory item not found.');
    if (!isPackagingItem(pickItem)) {
      throw new BadRequestException({
        label: 'Not Packaging',
        detail: 'Choose an item of type Packaging that is not tracked by serial number.',
        errors: [{ field: 'inventoryItemId', message: 'Not a packaging item' }],
      });
    }
    return pickItem;
  }

  // Returns the location when packed orders may wait in it: an active one whose role is shipping, at the store in
  // context
  async requireShippingLocation(locationId: string, field = 'shippingLocationId'): Promise<Location> {
    const location = await this.locationsRepository.findById(locationId);
    if (!location || !location.isActive || location.locationRole !== LocationRoleValues.SHIPPING) {
      throw new BadRequestException({
        label: 'Not A Shipping Location',
        detail: 'Choose an active location whose role is Shipping Area.',
        errors: [{ field, message: 'Not a shipping location' }],
      });
    }
    return location;
  }

  // Throws unless the location can take stock back: an active storage or reserved storage location of the store
  async requireStorageLocation(
    siteId: string,
    locationId: string,
    field = 'restockLocationId',
    detail = 'Choose an active storage location at this store to put the material back in, or mark it wasted.',
  ): Promise<void> {
    const location = await this.locationsRepository.findById(locationId);
    if (
      !location ||
      location.siteId !== siteId ||
      !location.isActive ||
      !RESTOCK_ROLES.includes(location.locationRole)
    ) {
      throw new BadRequestException({
        label: 'Not A Storage Location',
        detail,
        errors: [{ field, message: 'Not a storage location' }],
      });
    }
  }

  // Returns the locked quants to take so much of a packaging item from, refused when the store has too little free
  async takePackagingStock(pickItem: PickItemRow, quantity: number): Promise<StockTake[]> {
    // Held for this transaction, so two orders cannot take the same packaging
    const quants = await this.quantsRepository.findPickQuants([pickItem.inventoryItemId], true);
    const { takes, missing } = planPackagingStock(quants, pickItem, quantity);
    if (missing.greaterThan(0)) {
      throw new ConflictException({
        label: 'Not Enough Stock',
        detail: `This store has ${new Decimal(quantity).minus(missing).toNumber()} free of this packaging item. Lower the quantity or choose another.`,
        errors: [{ field: 'quantity', message: 'Not enough free stock' }],
      });
    }
    return takes;
  }

  // Returns the locked stock for every material of a packaging type, refused when any one falls short
  async planMaterialStock(
    materials: { inventoryItemId: string; name: string; quantity: number }[],
  ): Promise<MaterialStockPlan[]> {
    const inventoryItemIds = materials.map((material) => material.inventoryItemId);
    const [pickItems, quants] = await Promise.all([
      this.quantsRepository.findPickItems(inventoryItemIds),
      // Held for this transaction, so two orders cannot take the same packaging
      this.quantsRepository.findPickQuants(inventoryItemIds, true),
    ]);
    return materials.map((material) => {
      const pickItem = pickItems.find((item) => item.inventoryItemId === material.inventoryItemId);
      if (!pickItem || !isPackagingItem(pickItem)) {
        throw new BadRequestException({
          label: 'Not Packaging',
          detail: `${material.name} is not a Packaging item, or is tracked by serial number. Fix the packaging type first.`,
          errors: [{ field: 'packagingTypeId', message: 'Has a non-packaging item' }],
        });
      }
      const { takes, missing } = planPackagingStock(
        quants.filter((quant) => quant.inventoryItemId === material.inventoryItemId),
        pickItem,
        material.quantity,
      );
      if (missing.greaterThan(0)) {
        throw new ConflictException({
          label: 'Not Enough Stock',
          detail: `This store has ${new Decimal(material.quantity).minus(missing).toNumber()} free of ${material.name}, and the packaging type takes ${material.quantity}. Choose another packaging type.`,
          errors: [{ field: 'packagingTypeId', message: 'Not enough packaging stock' }],
        });
      }
      return { inventoryItemId: material.inventoryItemId, takes };
    });
  }

  // Returns the locked stock for every material picked for a package, in the order sent. Refused whole, naming each
  // item by its place in the list, when any is not packaging or needs whole units, and then when any falls short
  async planPickedMaterialStock(
    items: { inventoryItemId: string; quantity: number }[],
  ): Promise<PickedMaterialStockPlan[]> {
    const inventoryItemIds = items.map((item) => item.inventoryItemId);
    const [pickItems, quants] = await Promise.all([
      this.quantsRepository.findPickItems(inventoryItemIds),
      // Held for this transaction, so two orders cannot take the same packaging
      this.quantsRepository.findPickQuants(inventoryItemIds, true),
    ]);
    const pickItemById = new Map(pickItems.map((pickItem) => [pickItem.inventoryItemId, pickItem]));

    const invalid: { field: string; message: string }[] = [];
    const picked = items.flatMap((item, index) => {
      const pickItem = pickItemById.get(item.inventoryItemId);
      if (!pickItem) {
        invalid.push({ field: `items.${index}.inventoryItemId`, message: 'Item not found' });
        return [];
      }
      if (!isPackagingItem(pickItem)) {
        invalid.push({ field: `items.${index}.inventoryItemId`, message: 'Not a packaging item' });
        return [];
      }
      if (!pickItem.allowDecimal && !Number.isInteger(item.quantity)) {
        invalid.push({ field: `items.${index}.quantity`, message: 'Whole units only' });
        return [];
      }
      return [{ item, index, pickItem }];
    });
    if (invalid.length > 0) {
      throw new BadRequestException({
        label: 'Materials Need Attention',
        detail: `${pluralize('selected material', invalid.length, true)} cannot be added; fix or untick them and add again.`,
        errors: invalid,
      });
    }

    const short: { field: string; message: string }[] = [];
    const plans = picked.map(({ item, index, pickItem }) => {
      const { takes, missing } = planPackagingStock(
        quants.filter((quant) => quant.inventoryItemId === item.inventoryItemId),
        pickItem,
        item.quantity,
      );
      if (missing.greaterThan(0)) {
        const free = new Decimal(item.quantity).minus(missing).toNumber();
        short.push({ field: `items.${index}.quantity`, message: `Only ${free} free` });
      }
      return { inventoryItemId: item.inventoryItemId, quantity: item.quantity, takes };
    });
    if (short.length > 0) {
      throw new ConflictException({
        label: 'Not Enough Stock',
        detail: `This store has too little free stock for ${pluralize('selected material', short.length, true)}. Lower the quantities or untick them, and add again.`,
        errors: short,
      });
    }
    return plans;
  }

  // Returns the pick a scan or a named pick packs and how much of it: one line unit's worth unless a quantity is named
  async findPickToPack(
    orderId: string,
    packed: Map<string, number>,
    by: { code?: string; allocationId?: string; quantity?: number },
  ): Promise<PickToPack> {
    const [allocations, items] = await Promise.all([
      this.ordersRepository.findPickAllocations(orderId),
      this.ordersRepository.findItemsByOrderId(orderId),
    ]);
    // Packaging is not packed pick by pick, so a scan never lands on it
    const held = allocations.filter((row) => row.orderItemId && !row.packedAt && !row.issuedAt);
    const unpacked = (row: PickAllocationRow) => new Decimal(row.quantity).minus(packed.get(row.id) ?? 0);

    const code = by.code?.trim();
    const row = code
      ? matchScannedPick(held, code, (pick) => unpacked(pick).lessThanOrEqualTo(0))
      : held.find((pick) => pick.id === by.allocationId);
    if (!row?.orderItemId) throw new NotFoundException('This stock is no longer set aside for the order.');
    if (!code && row.serialId) {
      throw new BadRequestException({
        label: 'Serial Number Needed',
        detail: 'Scan or enter the serial number of the unit to pack it.',
      });
    }
    const left = unpacked(row);
    if (left.lessThanOrEqualTo(0)) {
      throw new BadRequestException({
        label: 'Already Packed',
        detail: 'All of this pick is in a package already. Scan the next item.',
      });
    }

    let quantity = left;
    if (!row.serialId && by.quantity !== undefined) {
      if (new Decimal(by.quantity).greaterThan(left)) {
        throw new BadRequestException({
          label: 'More Than Picked',
          detail: `Only ${left.toNumber()} of this pick is left to pack.`,
          errors: [{ field: 'quantity', message: 'More than is left' }],
        });
      }
      quantity = new Decimal(by.quantity);
    } else if (!row.serialId) {
      // One unit of the line's worth of this item, read back from what was set aside for the line
      const item = items.find((line) => line.id === row.orderItemId);
      const ofComponent = allocations.filter(
        (pick) => pick.orderItemId === row.orderItemId && pick.inventoryItemId === row.inventoryItemId,
      );
      const perUnit = item?.allocatedQuantity
        ? ofComponent
            .reduce((total, pick) => total.plus(pick.quantity), new Decimal(0))
            .dividedBy(item.allocatedQuantity)
            .toDecimalPlaces(3)
        : left;
      if (perUnit.greaterThan(0)) quantity = Decimal.min(perUnit, left);
    }

    return {
      allocationId: row.id,
      orderItemId: row.orderItemId,
      quantity: quantity.toNumber(),
      completes: quantity.greaterThanOrEqualTo(left),
    };
  }

  // Gives up packaging material held for the order that is not packed yet
  async removePackaging(orderId: string, allocationId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const row = await this.ordersRepository.findQuantAllocationForUpdate(orderId, allocationId);
      // Package material is given up through its package, so its stock and the material row stay in step
      if (!row || row.orderItemId || row.orderPackageInventoryItemId) {
        throw new NotFoundException('This packaging is no longer held for the order.');
      }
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

  // Moves so much of an allocation's stock to another location, still held for the order, answering with its new quant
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
    const quantId = await this.createQuantLike(orderId, source, quantity, locationId);
    await this.quantsRepository.adjustReserved(quantId, quantity);
    if (row.serialId) await this.quantsRepository.moveSerials([row.serialId], quantId);
    return quantId;
  }

  // Puts so much of an issued material row back on hand: into the quant it left, or into a storage location with the
  // lot and cost it left with
  private async restockMaterial(
    orderId: string,
    row: OrderItemQuantAllocation,
    quantity: number,
    locationId: string | null,
  ): Promise<void> {
    if (locationId) {
      const origin = await this.quantsRepository.findQuantForUpdate(row.quantId);
      if (!origin) throw new NotFoundException('The stock this material came from was not found.');
      if (origin.locationId !== locationId) {
        await this.createQuantLike(orderId, origin, quantity, locationId);
        return;
      }
    }
    await this.quantsService.adjustQuantScoped(row.quantId, {
      tracking: InventoryTrackingValues.QUANTITY,
      delta: quantity,
    });
  }

  // Adds so much stock at a location with a source quant's lot, supplier, unit cost and currency, answering with its quant.
  // Created as plain quantity: the units of a serial-tracked item move with their stock instead of being made anew
  private async createQuantLike(
    orderId: string,
    source: InventoryItemQuant,
    quantity: number,
    locationId: string,
  ): Promise<string> {
    const { quant } = await this.quantsService.createQuantScoped({
      inventoryItemId: source.inventoryItemId,
      locationId,
      tracking: InventoryTrackingValues.QUANTITY,
      quantity,
      unitCost: source.unitCost,
      lotId: source.lotId,
      supplierId: source.supplierId,
      costCurrency: source.costCurrency ?? undefined,
      sourceType: CostSourceTypeValues.STOCK_TRANSFER,
      sourceId: orderId,
    });
    return quant.id;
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

// Where material taken out of a package goes when someone chose: a storage location, or written off when wasted (null)
export function restockTo(locationId: string | null): MaterialRestock {
  return locationId ? { to: 'location', locationId } : { to: 'waste' };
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

// Tells whether an item can be packaging material: of type Packaging and not tracked by serial number
function isPackagingItem(pickItem: PickItemRow): boolean {
  return pickItem.type === InventoryItemTypeValues.PACKAGING && !isSerialTracked(pickItem.tracking);
}

// Takes so much of a packaging item from its quants in pick order, answering with what free stock could not cover
function planPackagingStock(
  quants: PickQuantRow[],
  pickItem: PickItemRow,
  quantity: number,
): { takes: StockTake[]; missing: Decimal } {
  let left = new Decimal(quantity);
  const takes: StockTake[] = [];
  for (const quant of inPickOrder(quants, pickItem.pickStrategy)) {
    if (left.lessThanOrEqualTo(0)) break;
    const taken = Decimal.min(left, new Decimal(quant.quantity).minus(quant.reservedQuantity));
    if (taken.lessThanOrEqualTo(0)) continue;
    left = left.minus(taken);
    takes.push({ inventoryItemId: pickItem.inventoryItemId, quantId: quant.quantId, quantity: taken.toNumber() });
  }
  return { takes, missing: left };
}

// The pick a scanned code stands for. Scanners differ in letter case, so the match ignores it. A pick already
// verified is passed over for one still to check, so scanning the same lot twice checks two picks of it
function matchScannedPick(
  held: PickAllocationRow[],
  code: string,
  isDone: (pick: PickAllocationRow) => boolean = (pick) => !!pick.verifiedAt,
): PickAllocationRow {
  const scanned = code.toLowerCase();
  const same = (value: string | null) => value?.toLowerCase() === scanned;
  const matches = [
    ...held.filter((pick) => same(pick.serialNumber)),
    ...held.filter((pick) => !pick.serialId && same(pick.lotNumber)),
    ...held.filter((pick) => !pick.serialId && same(pick.inventoryItemSku)),
  ];
  const match = matches.find((pick) => !isDone(pick)) ?? matches[0];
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
