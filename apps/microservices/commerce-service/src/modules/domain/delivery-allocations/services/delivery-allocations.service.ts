import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import {
  InventoryItemQuantsDomainRepository,
  type PickItemRow,
  type PickQuantRow,
} from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { valueAt } from '@domain/inventory-item-sites/services/valuation-math';
import { LocationsDomainRepository } from '@domain/locations/repositories/locations.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import {
  CostSourceTypeValues,
  type DeliveryAllocation,
  decimalsMessage,
  fitsDecimals,
  InventoryItemLedgerReferenceTypeValues,
  type InventoryItemLedgerType,
  InventoryItemLedgerTypeValues,
  type InventoryItemQuant,
  InventoryItemTypeValues,
  InventoryTrackingValues,
  type Location,
  type LocationRole,
  LocationRoleValues,
  type NewDeliveryAllocation,
  OPEN_OUTBOUND_DELIVERY_STATUSES,
  OutboundDeliveryStatusValues,
  overDecimals,
  SerialStatusValues,
} from '@/db/schema';
import { countedOf, movedPieces, partOf, piecesTogether, restOf, type StockAmount } from '../counted-stock';
import { freeAmount, inPickOrder, isSerialTracked, planDeliveryStock, type StockTake } from '../delivery-stock-plan';
import {
  type DeliveryAllocationRow,
  DeliveryAllocationsDomainRepository,
  type PickAllocationRow,
} from '../repositories/delivery-allocations.repository';

// Stock an order held and gave up without sending it
export interface ReleasedStock extends StockAmount {
  allocationId: string;
  inventoryItemId: string;
  quantId: string;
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
  // Its pieces when the allocation is counted in them, else its quantity
  quantity: number;
}

export interface AreaRow {
  allocationId: string;
  locationId: string;
  rowId: string;
}

export interface PickToPack {
  allocationId: string;
  deliveryItemId: string;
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

// Stock moved between two locations of the site
type StockMove = StockAmount & { inventoryItemId: string };

// Stock a delivery moved on or off the shelf at a site, with what its batch carried for it
interface ValuedMove {
  inventoryItemId: string;
  siteId: string;
  quantity: number;
  packQty: number | null;
  batchValue: bigint;
}

export type MaterialRestock = { to: 'origin' } | { to: 'location'; locationId: string } | { to: 'waste' };

const RESTOCK_ROLES: readonly LocationRole[] = [LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE];

// The stock an order sets aside, from the moment it is placed until it leaves the store or is freed. It crosses what
// was ordered, what each line is made of and where that stock sits, so it is composed here rather than inside any
// one of them. Every method runs in the caller's transaction, under the store the order belongs to
// How much more or less a batch in one place weighs than its stock says
export interface WeightCorrection {
  quantId: string;
  inventoryItemId: string;
  quantity: number;
}

@Injectable()
export class DeliveryAllocationsDomainService {
  private readonly logger = new Logger(DeliveryAllocationsDomainService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: DeliveryAllocationsDomainRepository,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly itemValuationService: ItemValuationDomainService,
    private readonly locationsRepository: LocationsDomainRepository,
  ) {}

  // Sets stock aside for every line that still lacks some: as many of the line as the store's stock covers, from the
  // quants the item's pick strategy takes first. The stock stays on the shelf, held for this delivery. Safe to repeat —
  // a line already covered is left alone, so a later call only fills what stock has arrived for
  async allocate(deliveryId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.repository.findDelivery(deliveryId);
      if (!delivery) throw new NotFoundException('Delivery not found.');
      // A delivery that has left the store, or was cancelled, sets nothing more aside
      if (!OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status)) return;

      const items = await this.repository.findItems(deliveryId);
      const open = items
        .map((item) => ({
          ...item,
          quantity: new Decimal(item.quantity).minus(item.allocatedQuantity).toNumber(),
        }))
        .filter((item) => item.quantity > 0);
      if (open.length === 0) return;

      const components = await this.repository.findItemComponents(deliveryId);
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

      const plan = planDeliveryStock(
        open,
        components.map((component) => ({
          deliveryItemId: component.deliveryItemId,
          inventoryItemId: component.inventoryItemId,
          quantity: component.quantity,
          uomId: component.uomId,
          factor: factors.get(component.inventoryItemId, component.uomId),
        })),
        pickItemById,
        stock,
      );

      const alreadyAllocated = new Map(items.map((item) => [item.id, item.allocatedQuantity]));
      let held = 0;
      for (const line of plan) {
        if (line.sendableQuantity === 0) continue;
        await this.repository.setItemAllocatedQuantity(
          line.itemId,
          new Decimal(alreadyAllocated.get(line.itemId) ?? 0).plus(line.sendableQuantity).toNumber(),
        );
        const rows: NewDeliveryAllocation[] = [];
        for (const take of line.takes) {
          await this.quantsRepository.adjustReserved(take.quantId, take.quantity, movedPieces(take, 1));
          const base = {
            outboundDeliveryId: deliveryId,
            outboundDeliveryItemId: line.itemId,
            inventoryItemId: take.inventoryItemId,
            quantId: take.quantId,
          };
          if (!serialQuantIds.includes(take.quantId)) {
            rows.push({ ...base, quantity: take.quantity, packQty: take.packQty });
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
        await this.repository.createAllocations(rows);
        held += rows.length;
      }
      if (held > 0) this.logger.log(`Delivery ${deliveryId} — stock set aside from ${held} quant(s)`);
    });
  }

  // Packs the stock whoever packs has verified, and marks each line packed for as many as that stock covers. A pick
  // left unverified does not go out: its stock is freed, and so is verified stock a line cannot use because another of
  // its components was not verified. The lines that go out short make the order partially fulfilled when it is handed
  // over. Packaging added to the whole delivery goes out with whatever is packed; package material left stock as it went
  // into its package, so it is neither moved nor held again here. Given a shipping location, the packed stock moves there
  // to wait for its courier; it stays on hand, held for the delivery, either way. Refused when nothing was set aside, or
  // nothing verified covers a whole unit. Answers with what it packed, and with the unverified picks named as damaged,
  // freed like the rest, for the caller to write off
  async pack(
    deliveryId: string,
    damagedAllocationIds: string[] = [],
    shippingLocationId?: string,
    packages?: OrderPackingState,
  ): Promise<PackOutcome> {
    return this.database.runInTransaction(async () => {
      const items = await this.repository.findItems(deliveryId);
      if (items.every((item) => item.allocatedQuantity === 0)) {
        throw new BadRequestException({
          label: 'No Stock',
          detail: 'None of the items are in stock at this store. Put the order on hold or cancel it.',
        });
      }

      const rows = await this.repository.findAllocations(deliveryId);
      const isGone = (row: DeliveryAllocation) => !!row.packedAt || !!row.issuedAt;
      const held = rows.filter((row) => !isGone(row));
      if (held.length === 0) {
        await this.repository.fulfilAllocatedItems(deliveryId);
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
      const checkedOf = (row: DeliveryAllocation) =>
        inPackages ? new Decimal(inPackages.get(row.id) ?? 0) : row.verifiedAt ? countedOf(row) : new Decimal(0);
      const isChecked = (row: DeliveryAllocation) => (inPackages ? checkedOf(row).greaterThan(0) : !!row.verifiedAt);

      const packed: { row: DeliveryAllocationRow; amount: StockAmount }[] = [];
      const freedSerialIds: string[] = [];
      const freedRowIds: string[] = [];
      const damaged: ReleasedStock[] = [];
      const trims: PackOutcome['trims'] = [];
      const free = async (row: DeliveryAllocationRow, amount: StockAmount) => {
        await this.quantsRepository.adjustReserved(row.quantId, -amount.quantity, movedPieces(amount, -1));
        if (countedOf(amount).lessThan(countedOf(row))) return;
        freedRowIds.push(row.id);
        if (row.serialId) freedSerialIds.push(row.serialId);
      };

      for (const item of items) {
        const own = rows.filter((row) => row.outboundDeliveryItemId === item.id);
        const ownHeld = own.filter((row) => !isGone(row));
        if (ownHeld.length === 0 || item.allocatedQuantity === 0) continue;

        // What one unit of the line takes of each stock item, read back from what was set aside for the line
        const sum = (list: typeof own) => list.reduce((total, row) => total.plus(countedOf(row)), new Decimal(0));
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
            const amount = partOf(row, take, row.stockDecimals);
            left = left.minus(take);
            if (take > 0) {
              if (countedOf(row).greaterThan(take)) await this.repository.setQuantity(row.id, amount);
              packed.push({ row, amount });
            }
            if (countedOf(row).greaterThan(take)) await free(row, restOf(row, amount));
            // A package keeps no more of a row than goes out; a row freed whole takes its package rows with it
            if (inPackages && take > 0 && checked.greaterThan(take)) trims.push({ allocationId: row.id, keep: take });
            // Only the part of a row never put in a package can be damaged
            const unchecked = restOf(row, partOf(row, checked, row.stockDecimals));
            if (countedOf(unchecked).greaterThan(0) && damagedAllocationIds.includes(row.id)) {
              damaged.push({ ...toReleased(row), ...unchecked });
            }
          }
          for (const row of component.unverified) {
            await free(row, row);
            if (damagedAllocationIds.includes(row.id)) damaged.push(toReleased(row));
          }
        }
        await this.repository.setItemAllocatedQuantity(item.id, sendable);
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
      // Packaging added to the whole delivery is not checked pick by pick: it goes out with the delivery. Package material
      // is issued already, so it is not among the held rows
      packed.push(...held.filter((row) => !row.outboundDeliveryItemId).map((row) => ({ row, amount: row })));

      const packedAt = new Date();
      const moved: StockMove[] = [];
      for (const { row, amount } of packed) {
        const quantId = shippingLocationId
          ? await this.moveToLocation(deliveryId, row, amount, shippingLocationId)
          : row.quantId;
        if (quantId !== row.quantId)
          moved.push({ inventoryItemId: row.inventoryItemId, quantity: amount.quantity, packQty: amount.packQty });
        await this.repository.pack(row.id, quantId, packedAt);
      }

      await this.quantsRepository.setSerialStatus(freedSerialIds, SerialStatusValues.AVAILABLE);
      await this.repository.deleteByIds(freedRowIds);
      await this.repository.fulfilAllocatedItems(deliveryId);
      await this.writeLedger(deliveryId, InventoryItemLedgerTypeValues.TRANSFER_OUT, moved, -1);
      await this.writeLedger(deliveryId, InventoryItemLedgerTypeValues.TRANSFER_IN, moved, 1);
      this.logger.log(
        `Delivery ${deliveryId} packed — ${packed.length} pick(s) packed, ${moved.length} moved to shipping, ${freedRowIds.length} unverified freed`,
      );
      return {
        damaged,
        trims,
        packed: packed.map(({ row, amount }) => ({ allocationId: row.id, quantity: countedOf(amount).toNumber() })),
      };
    });
  }

  // Moves packed stock to the shipping areas its packages wait in. Each allocation keeps its own row for the first
  // area it goes to and gets a copy for every other one, so each row sits in one area; the parts of an allocation
  // must add up to all of it. Answers with the row each allocation's part in each area now is
  async moveToAreas(deliveryId: string, parts: AreaPart[]): Promise<AreaRow[]> {
    return this.database.runInTransaction(async () => {
      const rows = await this.repository.findAllocations(deliveryId);
      const areasOf = new Map<string, Map<string, Decimal>>();
      for (const part of parts) {
        const areas = areasOf.get(part.allocationId) ?? new Map<string, Decimal>();
        areas.set(part.locationId, (areas.get(part.locationId) ?? new Decimal(0)).plus(part.quantity));
        areasOf.set(part.allocationId, areas);
      }

      const placed: AreaRow[] = [];
      const moved = new Map<string, StockMove[]>();
      for (const [allocationId, areas] of areasOf) {
        const row = rows.find((candidate) => candidate.id === allocationId);
        if (!row || !row.packedAt || row.issuedAt) {
          throw new NotFoundException('The packed stock of this delivery changed while it was being moved. Try again.');
        }
        const total = [...areas.values()].reduce((sum, quantity) => sum.plus(quantity), new Decimal(0));
        if (!total.equals(countedOf(row)) || (row.serialId && areas.size > 1)) {
          throw new ConflictException({
            label: 'Packages Changed',
            detail: 'What the packages hold no longer matches the packed stock. Check the packages and try again.',
          });
        }

        let first = true;
        let left: StockAmount = row;
        for (const [locationId, counted] of areas) {
          const amount = partOf(left, counted, row.stockDecimals);
          left = restOf(left, amount);
          const quantId = await this.moveToLocation(deliveryId, row, amount, locationId);
          if (quantId !== row.quantId) {
            const into = moved.get(locationId) ?? [];
            into.push({ inventoryItemId: row.inventoryItemId, ...amount });
            moved.set(locationId, into);
          }
          if (first) {
            if (areas.size > 1) await this.repository.setQuantity(row.id, amount);
            await this.repository.pack(row.id, quantId, row.packedAt);
            placed.push({ allocationId, locationId, rowId: row.id });
            first = false;
            continue;
          }
          const [copy] = await this.repository.createAllocations([
            {
              outboundDeliveryId: deliveryId,
              outboundDeliveryItemId: row.outboundDeliveryItemId,
              inventoryItemId: row.inventoryItemId,
              quantId,
              serialId: row.serialId,
              ...amount,
              verifiedAt: row.verifiedAt,
              packedAt: row.packedAt,
            },
          ]);
          placed.push({ allocationId, locationId, rowId: copy.id });
        }
      }

      // One entry per item for all it left its shelves, one per item for what each area took in
      await this.writeLedger(deliveryId, InventoryItemLedgerTypeValues.TRANSFER_OUT, [...moved.values()].flat(), -1);
      for (const into of moved.values()) {
        await this.writeLedger(deliveryId, InventoryItemLedgerTypeValues.TRANSFER_IN, into, 1);
      }
      this.logger.log(
        `Delivery ${deliveryId} — packed stock of ${areasOf.size} pick(s) moved to ${moved.size} shipping area(s)`,
      );
      return placed;
    });
  }

  // Unpacks the order's packed stock, still held for it, where it waits or moved to the location named
  async unpack(deliveryId: string, locationId?: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = await this.repository.findAllocations(deliveryId);
      const packed = rows.filter((row) => row.packedAt && !row.issuedAt);
      const moved: StockMove[] = [];
      for (const row of packed) {
        const quantId = locationId ? await this.moveToLocation(deliveryId, row, row, locationId) : row.quantId;
        if (quantId !== row.quantId) {
          moved.push({ inventoryItemId: row.inventoryItemId, quantity: row.quantity, packQty: row.packQty });
        }
        await this.repository.unpack(row.id, quantId);
      }

      await this.repository.unfulfilItems(deliveryId);
      await this.writeLedger(deliveryId, InventoryItemLedgerTypeValues.TRANSFER_OUT, moved, -1);
      await this.writeLedger(deliveryId, InventoryItemLedgerTypeValues.TRANSFER_IN, moved, 1);
      this.logger.log(
        `Delivery ${deliveryId} unpacked — ${packed.length} pick(s) no longer packed, ${moved.length} moved`,
      );
    });
  }

  // Takes the order's packed stock out of stock, as the order leaves the store. Safe to repeat: stock already taken
  // is left alone, which includes package material, issued as it went into its package
  async deduct(deliveryId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = await this.repository.findAllocations(deliveryId);
      const packed = rows.filter((row) => row.packedAt && !row.issuedAt);
      if (packed.length === 0) return;

      const left: ValuedMove[] = [];
      for (const row of packed) {
        const { quant, valueDelta } = await this.quantsService.adjustQuantScoped(row.quantId, {
          tracking: InventoryTrackingValues.QUANTITY,
          delta: -row.quantity,
          pieces: movedPieces(row, -1),
        });
        left.push({ ...row, siteId: quant.siteId, batchValue: -valueDelta });
        await this.quantsRepository.adjustReserved(row.quantId, -row.quantity, movedPieces(row, -1));
      }
      await this.quantsRepository.setSerialStatus(
        packed.flatMap((row) => (row.serialId ? [row.serialId] : [])),
        SerialStatusValues.CONSUMED,
      );
      await this.repository.markIssued(deliveryId, new Date());
      await this.writeValuedLedger(deliveryId, InventoryItemLedgerTypeValues.ORDER_DEDUCT, left);
      this.logger.log(`Delivery ${deliveryId} handed over — ${packed.length} pick(s) taken out of stock`);
    });
  }

  // Gives up everything set aside for the delivery: stock held or packed is freed where it sits — packed stock stays in
  // its shipping location until it is moved back — and stock already taken out goes back into the quant it left.
  // Package material is not touched: the caller returns it first, where each material's choice sends it
  async release(deliveryId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const rows = (await this.repository.findAllocations(deliveryId)).filter((row) => !row.deliveryPackageMaterialId);
      const issued: ValuedMove[] = [];
      for (const row of rows) {
        if (!row.issuedAt) {
          await this.quantsRepository.adjustReserved(row.quantId, -row.quantity, movedPieces(row, -1));
          continue;
        }
        const { quant, valueDelta } = await this.quantsService.adjustQuantScoped(row.quantId, {
          tracking: InventoryTrackingValues.QUANTITY,
          delta: row.quantity,
          pieces: movedPieces(row, 1),
        });
        issued.push({ ...row, siteId: quant.siteId, batchValue: valueDelta });
      }
      // Every unit the order held or took is free again
      await this.quantsRepository.setSerialStatus(
        rows.flatMap((row) => (row.serialId ? [row.serialId] : [])),
        SerialStatusValues.AVAILABLE,
      );
      await this.writeValuedLedger(deliveryId, InventoryItemLedgerTypeValues.ORDER_CANCEL, issued);
      // Only the rows given up here: material rows left behind keep their package from being deleted
      await this.repository.deleteByIds(rows.map((row) => row.id));
      await this.repository.resetItemsStock(deliveryId);
      if (rows.length > 0) {
        this.logger.log(
          `Delivery ${deliveryId} — ${rows.length - issued.length} held allocation(s) freed, ${issued.length} returned to stock`,
        );
      }
    });
  }

  // Moves one allocation that is still only held to other stock of the same item: another quant with enough free, or
  // for a serial-tracked item another free unit. What was held before is freed, and answered with so the caller can
  // write it off when it is damaged; nothing is answered when the pick did not move
  async change(
    deliveryId: string,
    allocationId: string,
    target: { quantId: string; serialId?: string },
    packedIn?: number,
  ): Promise<ReleasedStock | undefined> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.repository.findDelivery(deliveryId);
      if (!delivery) throw new NotFoundException('Delivery not found.');
      const row = await this.repository.findForUpdate(deliveryId, allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the delivery.');
      if (row.packedAt || row.issuedAt || !OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status)) {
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

      let amount: StockAmount = { quantity: row.quantity, packQty: row.packQty };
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
        const free = freeAmount(quant);
        if ((free.packQty === null) !== (row.packQty === null) || countedOf(free).lessThan(countedOf(row))) {
          throw new ConflictException({
            label: 'Not Enough Stock',
            detail: 'That location no longer has enough free stock. Choose another.',
            errors: [{ field: 'target', message: 'Not enough free stock' }],
          });
        }
        const [pickItem] = await this.quantsRepository.findPickItems([row.inventoryItemId]);
        if (!pickItem) throw new NotFoundException('Inventory item not found.');
        // The same pieces of another batch weigh what that batch weighs
        amount = partOf(free, countedOf(row), pickItem.decimals);
      }

      await this.quantsRepository.adjustReserved(row.quantId, -row.quantity, movedPieces(row, -1));
      await this.quantsRepository.adjustReserved(quant.id, amount.quantity, movedPieces(amount, 1));
      await this.repository.move(row.id, quant.id, row.serialId ? (target.serialId ?? null) : null, amount);
      this.logger.log(`Delivery ${deliveryId} — allocation ${row.id} moved to quant ${quant.id}`);
      return toReleased(row);
    });
  }

  // Sets what a pick of pieces weighs, before it is packed. Whatever it is off from what was set aside is weight of the
  // pieces left with its batch; when none are left the batch itself weighs that much more or less, which is returned for
  // the caller to correct in stock
  async weigh(deliveryId: string, allocationId: string, quantity: number): Promise<WeightCorrection | undefined> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.repository.findDelivery(deliveryId);
      if (!delivery) throw new NotFoundException('Delivery not found.');
      const row = await this.repository.findForUpdate(deliveryId, allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the delivery.');
      if (row.packedAt || row.issuedAt || !OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status)) {
        throw new BadRequestException({
          label: 'Already Packed',
          detail: 'This stock is packed, so what it weighs can no longer change.',
        });
      }
      if (row.packQty === null) {
        throw new BadRequestException({
          label: 'Not Counted in Pieces',
          detail: 'Only stock counted in pieces that each weigh their own is weighed as it is picked.',
        });
      }
      const [pickItem] = await this.quantsRepository.findPickItems([row.inventoryItemId]);
      const quant = await this.quantsRepository.findQuantForUpdate(row.quantId);
      if (!pickItem || !quant) throw new NotFoundException('Stock not found.');
      const errors = overDecimals([{ field: 'quantity', quantity }], {
        symbol: pickItem.uomSymbol,
        decimals: pickItem.decimals,
      });
      if (errors.length > 0) {
        throw new BadRequestException({ label: 'Too Many Decimals', detail: `${errors[0].message}.`, errors });
      }

      const difference = new Decimal(quantity).minus(row.quantity);
      if (difference.isZero()) return undefined;
      const free = freeAmount(quant);
      const piecesLeft = free.packQty === null ? 0 : free.packQty;
      if (piecesLeft > 0 && difference.gte(free.quantity)) {
        throw new BadRequestException({
          label: 'More Than the Batch Weighs',
          detail: `That leaves nothing for the ${pluralize('piece', piecesLeft, true)} still in stock. Check the weight, or count the stock first.`,
          errors: [{ field: 'quantity', message: 'More than the batch weighs' }],
        });
      }
      await this.quantsRepository.adjustReserved(quant.id, difference.toNumber());
      await this.repository.setQuantity(row.id, { quantity, packQty: row.packQty });
      this.logger.log(`Delivery ${deliveryId} — allocation ${row.id} weighed ${quantity}, was ${row.quantity}`);
      return piecesLeft > 0
        ? undefined
        : { quantId: quant.id, inventoryItemId: row.inventoryItemId, quantity: difference.toNumber() };
    });
  }

  // Marks one pick of the order checked by whoever packs. A scanned code is matched against the picks still to check:
  // a serial number names its unit, a lot number or SKU the first pick of that lot or item. A pick named directly is
  // taken on the packer's word, which a serial-numbered unit does not allow — its number has to be read
  async verify(deliveryId: string, by: { code?: string; allocationId?: string }): Promise<void> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.repository.findDelivery(deliveryId);
      if (!delivery) throw new NotFoundException('Delivery not found.');
      if (delivery.status !== OutboundDeliveryStatusValues.PACKING) {
        throw new BadRequestException({
          label: 'Not Being Packed',
          detail: 'Picks are verified while the delivery is being packed.',
        });
      }
      // Packaging is not checked pick by pick, so a scan never lands on it
      const held = (await this.repository.findPickAllocations(deliveryId)).filter(
        (row) => row.outboundDeliveryItemId && !row.packedAt && !row.issuedAt,
      );

      const code = by.code?.trim();
      const row = code ? matchScannedPick(held, code) : held.find((pick) => pick.id === by.allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the delivery.');
      if (!code && row.serialId) {
        throw new BadRequestException({
          label: 'Serial Number Needed',
          detail: 'Scan or enter the serial number of the unit to verify it.',
        });
      }
      if (row.verifiedAt) return;
      await this.repository.setVerified(row.id, new Date());
      this.logger.log(`Delivery ${deliveryId} — allocation ${row.id} verified`);
    });
  }

  // Takes back the check of one pick that is still on the shelf
  async unverify(deliveryId: string, allocationId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const row = await this.repository.findForUpdate(deliveryId, allocationId);
      if (!row) throw new NotFoundException('This stock is no longer set aside for the delivery.');
      if (row.packedAt || row.issuedAt) {
        throw new BadRequestException({
          label: 'Already Packed',
          detail: 'This stock is packed, so its check can no longer be taken back.',
        });
      }
      if (!row.verifiedAt) return;
      await this.repository.setVerified(row.id, null);
      this.logger.log(`Delivery ${deliveryId} — allocation ${row.id} no longer verified`);
    });
  }

  // Holds packaging material for the delivery: so much of one packaging item, from the quants its pick strategy takes
  // first. It goes out with the delivery when it is packed
  async addPackaging(deliveryId: string, inventoryItemId: string, quantity: number): Promise<void> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.repository.findDelivery(deliveryId);
      if (!delivery) throw new NotFoundException('Delivery not found.');
      if (delivery.status !== OutboundDeliveryStatusValues.PACKING) {
        throw new BadRequestException({
          label: 'Not Being Packed',
          detail: 'Packaging is added while the delivery is being packed.',
        });
      }

      const pickItem = await this.requirePackagingItem(inventoryItemId);
      const rows: NewDeliveryAllocation[] = (await this.takePackagingStock(pickItem, quantity)).map((take) => ({
        outboundDeliveryId: deliveryId,
        inventoryItemId,
        quantId: take.quantId,
        quantity: take.quantity,
      }));

      for (const row of rows) await this.quantsRepository.adjustReserved(row.quantId, row.quantity);
      await this.repository.createAllocations(rows);
      this.logger.log(
        `Delivery ${deliveryId} — packaging ${inventoryItemId} x${quantity} held from ${rows.length} quant(s)`,
      );
    });
  }

  // Takes the stock picked for one material row of a package out of stock at once, recording each part as issued from
  // the quant it left, so a later return knows where it came from
  async issueMaterialStock(deliveryId: string, materialId: string, takes: StockTake[]): Promise<void> {
    const left: ValuedMove[] = [];
    for (const take of takes) {
      const { quant, valueDelta } = await this.quantsService.adjustQuantScoped(take.quantId, {
        tracking: InventoryTrackingValues.QUANTITY,
        delta: -take.quantity,
      });
      left.push({ ...take, siteId: quant.siteId, batchValue: -valueDelta });
    }
    const issuedAt = new Date();
    await this.repository.createAllocations(
      takes.map((take) => ({
        outboundDeliveryId: deliveryId,
        inventoryItemId: take.inventoryItemId,
        quantId: take.quantId,
        quantity: take.quantity,
        deliveryPackageMaterialId: materialId,
        packedAt: issuedAt,
        issuedAt,
      })),
    );
    await this.writeValuedLedger(deliveryId, InventoryItemLedgerTypeValues.ORDER_DEDUCT, left);
  }

  // Gives back so much of the stock issued for package material, latest issued first, or all of it when no quantity is
  // named: into a storage location, or into the quant each part left. Wasted material goes back into its quant too,
  // and is answered with, part by part, so the caller can write it off as damage
  async returnMaterialStock(
    deliveryId: string,
    materialIds: string[],
    restock: MaterialRestock,
    quantity?: Decimal,
  ): Promise<ReleasedStock[]> {
    const rows = await this.repository.findMaterialAllocationsForUpdate(materialIds);
    let left = quantity ?? rows.reduce((total, row) => total.plus(row.quantity), new Decimal(0));
    const emptied: string[] = [];
    const returned: ValuedMove[] = [];
    const wasted: ReleasedStock[] = [];
    for (const row of rows) {
      if (left.lessThanOrEqualTo(0)) break;
      const part = Decimal.min(left, row.quantity);
      left = left.minus(part);
      returned.push(
        await this.restockMaterial(
          deliveryId,
          row,
          part.toNumber(),
          restock.to === 'location' ? restock.locationId : null,
        ),
      );
      if (restock.to === 'waste') wasted.push({ ...toReleased(row), quantity: part.toNumber() });
      if (part.equals(row.quantity)) emptied.push(row.id);
      else await this.repository.setQuantity(row.id, restOf(row, { quantity: part.toNumber(), packQty: null }));
    }
    await this.repository.deleteByIds(emptied);
    await this.writeValuedLedger(deliveryId, InventoryItemLedgerTypeValues.ORDER_CANCEL, returned);
    return wasted;
  }

  // Returns the item when it can be packaging material: of type Packaging and not tracked by serial number
  async requirePackagingItem(inventoryItemId: string): Promise<PickItemRow> {
    const [pickItem] = await this.quantsRepository.findPickItems([inventoryItemId]);
    if (!pickItem) throw new NotFoundException('Inventory item not found.');
    if (!isPackagingItem(pickItem)) {
      throw new BadRequestException({
        label: 'Not Packaging',
        detail: 'Choose an item of type Packaging that is not tracked by serial number or counted in pieces by batch.',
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
      if (!fitsDecimals(item.quantity, pickItem.decimals)) {
        invalid.push({
          field: `items.${index}.quantity`,
          message: decimalsMessage(pickItem.uomSymbol, pickItem.decimals),
        });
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
    deliveryId: string,
    packed: Map<string, number>,
    by: { code?: string; allocationId?: string; quantity?: number },
  ): Promise<PickToPack> {
    const [allocations, items] = await Promise.all([
      this.repository.findPickAllocations(deliveryId),
      this.repository.findItems(deliveryId),
    ]);
    // Packaging is not packed pick by pick, so a scan never lands on it
    const held = allocations.filter((row) => row.outboundDeliveryItemId && !row.packedAt && !row.issuedAt);
    const unpacked = (row: PickAllocationRow) => countedOf(row).minus(packed.get(row.id) ?? 0);

    const code = by.code?.trim();
    const row = code
      ? matchScannedPick(held, code, (pick) => unpacked(pick).lessThanOrEqualTo(0))
      : held.find((pick) => pick.id === by.allocationId);
    if (!row?.outboundDeliveryItemId)
      throw new NotFoundException('This stock is no longer set aside for the delivery.');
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
      if (row.packQty !== null && !quantity.isInteger()) {
        throw new BadRequestException({
          label: 'Whole Pieces Only',
          detail: `${row.inventoryItemName} is packed by the piece.`,
          errors: [{ field: 'quantity', message: 'Enter a whole number' }],
        });
      }
    } else if (!row.serialId) {
      // One unit of the line's worth of this item, read back from what was set aside for the line
      const item = items.find((line) => line.id === row.outboundDeliveryItemId);
      const ofComponent = allocations.filter(
        (pick) =>
          pick.outboundDeliveryItemId === row.outboundDeliveryItemId && pick.inventoryItemId === row.inventoryItemId,
      );
      const perUnit = item?.allocatedQuantity
        ? ofComponent
            .reduce((total, pick) => total.plus(countedOf(pick)), new Decimal(0))
            .dividedBy(item.allocatedQuantity)
            .toDecimalPlaces(3)
        : left;
      if (perUnit.greaterThan(0)) quantity = Decimal.min(perUnit, left);
    }

    return {
      allocationId: row.id,
      deliveryItemId: row.outboundDeliveryItemId,
      quantity: quantity.toNumber(),
      completes: quantity.greaterThanOrEqualTo(left),
    };
  }

  // Gives up packaging material held for the delivery that is not packed yet
  async removePackaging(deliveryId: string, allocationId: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const row = await this.repository.findForUpdate(deliveryId, allocationId);
      // Package material is given up through its package, so its stock and the material row stay in step
      if (!row || row.outboundDeliveryItemId || row.deliveryPackageMaterialId) {
        throw new NotFoundException('This packaging is no longer held for the delivery.');
      }
      if (row.packedAt || row.issuedAt) {
        throw new BadRequestException({
          label: 'Already Packed',
          detail: 'This packaging is packed with the delivery, so it can no longer be removed.',
        });
      }
      await this.quantsRepository.adjustReserved(row.quantId, -row.quantity, movedPieces(row, -1));
      await this.repository.deleteByIds([row.id]);
      this.logger.log(`Delivery ${deliveryId} — packaging ${row.id} removed`);
    });
  }

  // Moves so much of an allocation's stock to another location, still held for the delivery, answering with its new quant
  private async moveToLocation(
    deliveryId: string,
    row: Pick<DeliveryAllocation, 'quantId' | 'serialId'>,
    amount: StockAmount,
    locationId: string,
  ): Promise<string> {
    const source = await this.quantsRepository.findQuantForUpdate(row.quantId);
    if (!source) throw new NotFoundException('The stock set aside for this delivery was not found.');
    if (source.locationId === locationId) return source.id;

    await this.quantsService.adjustQuantScoped(source.id, {
      tracking: InventoryTrackingValues.QUANTITY,
      delta: -amount.quantity,
      pieces: movedPieces(amount, -1),
    });
    await this.quantsRepository.adjustReserved(source.id, -amount.quantity, movedPieces(amount, -1));
    const quantId = await this.createQuantLike(deliveryId, source, amount, locationId);
    await this.quantsRepository.adjustReserved(quantId, amount.quantity, movedPieces(amount, 1));
    if (row.serialId) await this.quantsRepository.moveSerials([row.serialId], quantId);
    return quantId;
  }

  // Puts so much of an issued material row back on hand: into the quant it left, or into a storage location with the
  // lot and cost it left with; answers with what came back and what its batch carries for it
  private async restockMaterial(
    deliveryId: string,
    row: DeliveryAllocation,
    quantity: number,
    locationId: string | null,
  ): Promise<ValuedMove> {
    const move = { inventoryItemId: row.inventoryItemId, quantity, packQty: null };
    if (locationId) {
      const origin = await this.quantsRepository.findQuantForUpdate(row.quantId);
      if (!origin) throw new NotFoundException('The stock this material came from was not found.');
      if (origin.locationId !== locationId) {
        await this.createQuantLike(deliveryId, origin, move, locationId);
        return { ...move, siteId: origin.siteId, batchValue: valueAt(quantity, origin.unitCost) };
      }
    }
    const { quant, valueDelta } = await this.quantsService.adjustQuantScoped(row.quantId, {
      tracking: InventoryTrackingValues.QUANTITY,
      delta: quantity,
    });
    return { ...move, siteId: quant.siteId, batchValue: valueDelta };
  }

  // Adds so much stock at a location with a source quant's lot, supplier, unit cost and currency, answering with its quant.
  // Created as plain quantity, or as its lot's pieces when counted in them: the units of a serial-tracked item move with
  // their stock instead of being made anew
  private async createQuantLike(
    deliveryId: string,
    source: InventoryItemQuant,
    amount: StockAmount,
    locationId: string,
  ): Promise<string> {
    const { quant } = await this.quantsService.createQuantScoped({
      inventoryItemId: source.inventoryItemId,
      locationId,
      tracking: amount.packQty === null ? InventoryTrackingValues.QUANTITY : InventoryTrackingValues.LOT,
      quantity: amount.quantity,
      pieces: movedPieces(amount, 1),
      unitCost: source.unitCost,
      lotId: source.lotId,
      supplierId: source.supplierId,
      costCurrency: source.costCurrency ?? undefined,
      sourceType: CostSourceTypeValues.STOCK_TRANSFER,
      sourceId: deliveryId,
    });
    return quant.id;
  }

  // One ledger entry per stock item, for the total the delivery moved between locations of its site
  private async writeLedger(
    deliveryId: string,
    type: InventoryItemLedgerType,
    moves: StockMove[],
    sign: 1 | -1,
  ): Promise<void> {
    for (const itemMoves of Object.values(_.groupBy(moves, 'inventoryItemId'))) {
      const pieces = piecesTogether(itemMoves);
      await this.ledgerService.createEntry({
        inventoryItemId: itemMoves[0].inventoryItemId,
        type,
        quantity: Decimal.sum(0, ...itemMoves.map((move) => move.quantity))
          .times(sign)
          .toNumber(),
        packQty: pieces === null ? null : pieces * sign,
        referenceType: InventoryItemLedgerReferenceTypeValues.ORDER,
        referenceId: deliveryId,
      });
    }
  }

  // Takes what left the site's stock out of each item's valuation there, or puts back what returned, and writes one
  // ledger entry per stock item for the total and what it was worth
  private async writeValuedLedger(
    deliveryId: string,
    type: typeof InventoryItemLedgerTypeValues.ORDER_DEDUCT | typeof InventoryItemLedgerTypeValues.ORDER_CANCEL,
    moves: ValuedMove[],
  ): Promise<void> {
    const leaves = type === InventoryItemLedgerTypeValues.ORDER_DEDUCT;
    for (const itemMoves of Object.values(_.groupBy(moves, 'inventoryItemId'))) {
      const [{ inventoryItemId, siteId }] = itemMoves;
      const total = Decimal.sum(0, ...itemMoves.map((move) => move.quantity));
      const pieces = piecesTogether(itemMoves);
      const batchValue = itemMoves.reduce((sum, move) => sum + move.batchValue, 0n);
      const source = {
        inventoryItemId,
        siteId,
        sourceType: CostSourceTypeValues.OUTBOUND_DELIVERY,
        sourceId: deliveryId,
      };
      const value = leaves
        ? await this.itemValuationService.applyIssue(source, total, batchValue)
        : await this.itemValuationService.applyReturn(source, total, batchValue);
      await this.ledgerService.createEntry({
        inventoryItemId,
        type,
        quantity: (leaves ? total.negated() : total).toNumber(),
        packQty: pieces !== null && leaves ? -pieces : pieces,
        value: leaves ? -value : value,
        referenceType: InventoryItemLedgerReferenceTypeValues.ORDER,
        referenceId: deliveryId,
      });
    }
  }
}

// Where material taken out of a package goes when someone chose: a storage location, or written off when wasted (null)
export function restockTo(locationId: string | null): MaterialRestock {
  return locationId ? { to: 'location', locationId } : { to: 'waste' };
}

function toReleased(row: DeliveryAllocation): ReleasedStock {
  return {
    allocationId: row.id,
    inventoryItemId: row.inventoryItemId,
    quantId: row.quantId,
    quantity: row.quantity,
    packQty: row.packQty,
    serialId: row.serialId,
  };
}

// Tells whether an item can be packaging material: of type Packaging, not tracked by serial number nor counted in
// pieces of their own weight
function isPackagingItem(pickItem: PickItemRow): boolean {
  return (
    pickItem.type === InventoryItemTypeValues.PACKAGING &&
    !isSerialTracked(pickItem.tracking) &&
    pickItem.pieceUomId === null
  );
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
    takes.push({
      inventoryItemId: pickItem.inventoryItemId,
      quantId: quant.quantId,
      quantity: taken.toNumber(),
      packQty: null,
    });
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
    detail: `Nothing set aside for this delivery matches "${code}". Check the item, lot or serial number.`,
    errors: [{ field: 'code', message: 'Not on this pick list' }],
  });
}
