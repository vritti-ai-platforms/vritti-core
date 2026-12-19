import {
  type AreaPart,
  type MaterialRestock,
  OrderAllocationsDomainService,
  type PackOutcome,
  restockTo,
} from '@domain/order-allocations/services/order-allocations.service';
import type { OrderPackageRow } from '@domain/order-packages/repositories/order-packages.repository';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type { OrderDto } from '@domain/orders/dto/entity/order.dto';
import type { ChangeOrderAllocationDto } from '@domain/orders/dto/request/change-order-allocation.dto';
import type { DamagedOrderPickDto } from '@domain/orders/dto/request/damaged-order-pick.dto';
import type { OrderMaterialReturnDto } from '@domain/orders/dto/request/order-material-return.dto';
import type { OrderPackageLocationDto } from '@domain/orders/dto/request/order-package-location.dto';
import {
  type UndoOrderPackingDto,
  UndoOrderPackingStockValues,
} from '@domain/orders/dto/request/undo-order-packing.dto';
import type { UndoOrderPickListDto } from '@domain/orders/dto/request/undo-order-pick-list.dto';
import { OrderActionValues } from '@domain/orders/order-flow';
import { BEFORE_FULFILLMENT_STATUSES } from '@domain/orders/order-transitions';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type Order,
  type OrderShipmentStatus,
  OrderShipmentStatusValues,
  type OrderStatus,
  OrderStatusValues,
  OrderTypeValues,
} from '@/db/schema';
import { OrderHandOversService } from '../../deliveries/services/order-hand-overs.service';
import { OrdersDamageService } from './orders-damage.service';

interface ShippingAreas {
  shippingLocationId?: string;
  areaByPackage: Map<string, string>;
}

// An order's changes that move stock: starting to pack sets stock aside, packing moves that stock to a shipping location,
// handing it over takes it out of stock, cancelling gives it up. Each change and its stock move share one transaction
@Injectable()
export class OrdersStockService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersService: OrdersDomainService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly damageService: OrdersDamageService,
    private readonly handOversService: OrderHandOversService,
  ) {}

  // Moves the order's status. Starting to pack sets aside whatever stock the order still lacks, so the pick list shows
  // all there is. An order nobody ships has no packed step of its own: it is packed and taken out of stock as it is
  // handed over, straight from the shelf. One cancelled before it left the store gives up what it held, its package
  // material going where each return names, or written off when named wasted. Picks left unverified as packing ends are freed, and those named damaged
  // are written off
  async updateStatus(
    id: string,
    status: OrderStatus,
    siteAddress: Address,
    damagedPicks: DamagedOrderPickDto[] = [],
    leCurrencyCode = '',
    materialReturns: OrderMaterialReturnDto[] = [],
  ): Promise<OrderDto> {
    return this.database.runInTransaction(async () => {
      const returns =
        status === OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT
          ? await this.planMaterialReturns(id, materialReturns)
          : [];
      if (status === OrderStatusValues.PACKING_IN_PROGRESS) await this.allocationsService.allocate(id);
      if (status === OrderStatusValues.FULFILLED) {
        await this.pack(id, damagedPicks, leCurrencyCode, await this.packagesService.findAllByOrderId(id));
        await this.allocationsService.deduct(id);
      }
      const order = await this.ordersService.updateStatus(id, status);
      if (status === OrderStatusValues.FULFILLED) await this.handOversService.record(id, null, siteAddress);
      if (status === OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT) await this.release(id, returns, leCurrencyCode);
      return order;
    });
  }

  // Moves the shipment's status. Marking it packed (pickup pending) moves its stock to the shipping location named for
  // the whole order, or each package's stock to the area named for that package, where it waits, still held; the
  // courier taking it (in transit) takes it out of stock; cancelling it gives the stock up, its package material going
  // where each return names
  async updateShipmentStatus(
    id: string,
    shipmentStatus: OrderShipmentStatus,
    siteAddress: Address,
    damagedPicks: DamagedOrderPickDto[] = [],
    leCurrencyCode = '',
    shippingLocationId?: string,
    materialReturns: OrderMaterialReturnDto[] = [],
    packageLocations?: OrderPackageLocationDto[],
  ): Promise<OrderDto> {
    return this.database.runInTransaction(async () => {
      const returns =
        shipmentStatus === OrderShipmentStatusValues.CANCELLED
          ? await this.planMaterialReturns(id, materialReturns)
          : [];
      const order = await this.ordersService.updateShipmentStatus(id, shipmentStatus);
      if (shipmentStatus === OrderShipmentStatusValues.PICKUP_PENDING) {
        const packages = await this.packagesService.findAllByOrderId(id);
        const areas = await this.planShippingAreas(packages, shippingLocationId, packageLocations);
        await this.pack(id, damagedPicks, leCurrencyCode, packages, areas);
      }
      if (shipmentStatus === OrderShipmentStatusValues.CANCELLED) await this.release(id, returns, leCurrencyCode);
      if (shipmentStatus !== OrderShipmentStatusValues.IN_TRANSIT) return order;
      await this.allocationsService.deduct(id);
      const handOver = await this.handOversService.record(id, null, siteAddress);
      return handOver.reopened ? this.ordersService.findById(id) : order;
    });
  }

  // Sets the shipment status the courier reports on its booking. Once the courier has the parcel its packed stock is out
  // of stock, whichever report says so first, and the order leaves as a delivery on that booking. A report on a booking
  // that already left as a delivery speaks no more for the order — a B2B order has opened again for its next one. False
  // when the report changed nothing
  async applyCourierStatus(
    id: string,
    shipmentStatus: OrderShipmentStatus,
    shipmentId: string,
    siteAddress: Address,
  ): Promise<boolean> {
    return this.database.runInTransaction(async () => {
      const before = await this.ordersService.findRowOrThrow(id);
      if (before.type === OrderTypeValues.B2B && (await this.handOversService.isLeftDelivery(shipmentId))) return false;
      const order = await this.ordersService.applyCourierStatus(id, shipmentStatus);
      if (!order) return false;
      await this.allocationsService.deduct(id);
      if (BEFORE_FULFILLMENT_STATUSES.includes(before.status))
        await this.handOversService.record(id, shipmentId, siteAddress);
      return true;
    });
  }

  // Takes a packing order back to unfulfilled, deleting its packages and freeing its stock as a cancellation does
  async undoPickList(dto: UndoOrderPickListDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const order = await this.ordersService.requireUndoable(dto.id, OrderActionValues.UNDO_PICK_LIST);
    const returns = await this.planMaterialReturns(order.id, dto.materialReturns ?? []);
    return this.database.runInTransaction(async () => {
      const result = await this.ordersService.undoStep(order, OrderActionValues.UNDO_PICK_LIST);
      await this.release(order.id, returns, leCurrencyCode);
      return result;
    });
  }

  // Reopens packing of an order with no courier booked, keeping its packed stock held and its packages' contents
  async undoPacking(dto: UndoOrderPackingDto): Promise<SuccessResponseDto> {
    const order = await this.ordersService.requireUndoable(dto.id, OrderActionValues.UNDO_PACKING);
    const locationId = await this.planUnpackLocation(order, dto);
    return this.database.runInTransaction(async () => {
      const result = await this.ordersService.undoStep(order, OrderActionValues.UNDO_PACKING);
      await this.allocationsService.unpack(order.id, locationId);
      if (locationId && dto.clearShippingArea) await this.packagesService.clearShippingLocations(order.id);
      return result;
    });
  }

  // Moves one pick of the order to other stock of the same item. The stock picked before is freed, or written off
  // when it is damaged
  async changeAllocation(dto: ChangeOrderAllocationDto, leCurrencyCode: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const packedIn = await this.packagesService.findSequenceHolding(dto.allocationId);
      const released = await this.allocationsService.change(
        dto.id,
        dto.allocationId,
        { quantId: dto.quantId, serialId: dto.serialId },
        packedIn,
      );
      if (dto.damaged && released) {
        await this.damageService.writeOff(dto.id, [{ ...released, note: dto.note }], leCurrencyCode);
      }
    });
  }

  // Packs the order's verified stock and sends it to its shipping areas, then writes off the unverified picks named
  // damaged
  private async pack(
    id: string,
    damagedPicks: DamagedOrderPickDto[],
    leCurrencyCode: string,
    packages: OrderPackageRow[],
    areas?: ShippingAreas,
  ): Promise<void> {
    const packing =
      packages.length > 0
        ? {
            openSequence: packages.find((pkg) => !pkg.sealedAt)?.sequence,
            packed: await this.packagesService.findPackedQuantities(id),
          }
        : undefined;
    const { damaged, trims, packed } = await this.allocationsService.pack(
      id,
      damagedPicks.map((pick) => pick.allocationId),
      areas?.shippingLocationId,
      packing,
    );
    await this.packagesService.trimItems(trims);
    if (areas && packages.length > 0 && packed.length > 0) {
      if (!areas.shippingLocationId) await this.moveToPackageAreas(id, packages, areas.areaByPackage, packed);
      await this.packagesService.setShippingLocations(areas.areaByPackage);
    }
    await this.damageService.writeOff(
      id,
      damaged.map((stock) => ({
        ...stock,
        note: damagedPicks.find((pick) => pick.allocationId === stock.allocationId)?.note,
      })),
      leCurrencyCode,
    );
  }

  // Splits each packed allocation by the packages holding it and moves every part to its package's area, then points
  // each package's rows at the allocation row its stock now sits in. Packaging added to the whole order sits in no
  // package, so it waits with the first one
  private async moveToPackageAreas(
    id: string,
    packages: OrderPackageRow[],
    areaByPackage: Map<string, string>,
    packed: PackOutcome['packed'],
  ): Promise<void> {
    const items = await this.packagesService.findItems(packages.map((pkg) => pkg.id));
    const firstArea = areaByPackage.get(packages[0].id);
    const parts: AreaPart[] = [];
    for (const { allocationId, quantity } of packed) {
      const own = items.filter((item) => item.allocationId === allocationId);
      if (own.length === 0 && firstArea) parts.push({ allocationId, locationId: firstArea, quantity });
      for (const item of own) {
        const locationId = areaByPackage.get(item.orderPackageId);
        if (locationId) parts.push({ allocationId, locationId, quantity: item.quantity });
      }
    }

    const rows = await this.allocationsService.moveToAreas(id, parts);
    await this.packagesService.setItemAllocations(
      items.flatMap((item) => {
        const locationId = areaByPackage.get(item.orderPackageId);
        const row = rows.find(
          (placed) => placed.allocationId === item.allocationId && placed.locationId === locationId,
        );
        return row && row.rowId !== item.allocationId ? [{ packageItemId: item.id, allocationId: row.rowId }] : [];
      }),
    );
  }

  // Sends each package material where it was planned to go, writing off what was named wasted, gives up everything
  // else the order held, then deletes its packages
  private async release(
    id: string,
    returns: { materialIds: string[]; restock: MaterialRestock }[],
    leCurrencyCode: string,
  ): Promise<void> {
    for (const { materialIds, restock } of returns) {
      const wasted = await this.allocationsService.returnMaterialStock(id, materialIds, restock);
      await this.damageService.writeOff(id, wasted, leCurrencyCode, 'packaging');
    }
    await this.allocationsService.release(id);
    await this.packagesService.deleteAllByOrderId(id);
  }

  // Checks where the packed order waits: one shipping location for the whole order, every package taking it, or one
  // area named for each package of the order, exactly once each
  private async planShippingAreas(
    packages: OrderPackageRow[],
    shippingLocationId: string | undefined,
    packageLocations: OrderPackageLocationDto[] | undefined,
  ): Promise<ShippingAreas> {
    if (shippingLocationId && packageLocations) {
      throw new BadRequestException({
        label: 'Choose One Way',
        detail: 'Choose one shipping location for the whole order or one for each package, not both.',
        errors: [{ field: 'packageLocations', message: 'Choose one way' }],
      });
    }
    if (shippingLocationId) {
      return { shippingLocationId, areaByPackage: new Map(packages.map((pkg) => [pkg.id, shippingLocationId])) };
    }
    if (!packageLocations || packages.length === 0) {
      throw new BadRequestException({
        label: 'Shipping Location Needed',
        detail: 'Choose the shipping location the packed order waits in.',
        errors: [{ field: 'shippingLocationId', message: 'Choose a shipping location' }],
      });
    }

    const named = new Set(packageLocations.map((entry) => entry.packageId));
    if (packageLocations.length !== packages.length || packages.some((pkg) => !named.has(pkg.id))) {
      throw new BadRequestException({
        label: 'Every Package Needs an Area',
        detail: 'Choose a shipping area for each package of the order, once each.',
        errors: [{ field: 'packageLocations', message: 'Choose an area for every package' }],
      });
    }
    for (const [index, entry] of packageLocations.entries()) {
      await this.allocationsService.requireShippingLocation(
        entry.shippingLocationId,
        `packageLocations.${index}.shippingLocationId`,
      );
    }
    return { areaByPackage: new Map(packageLocations.map((entry) => [entry.packageId, entry.shippingLocationId])) };
  }

  // Checks the returns named for a cancel and groups every package material of the order by where it goes: as
  // named, or back into the quant it left when not named
  private async planMaterialReturns(
    id: string,
    materialReturns: OrderMaterialReturnDto[],
  ): Promise<{ materialIds: string[]; restock: MaterialRestock }[]> {
    const packages = await this.packagesService.findAllByOrderId(id);
    const materials = await this.packagesService.findMaterials(packages.map((pkg) => pkg.id));
    const siteId = packages[0]?.siteId;
    for (const [index, entry] of materialReturns.entries()) {
      if (!siteId || !materials.some((material) => material.id === entry.materialId)) {
        throw new NotFoundException("A material named for return is no longer in the order's packages.");
      }
      if (entry.restockLocationId) {
        await this.allocationsService.requireStorageLocation(
          siteId,
          entry.restockLocationId,
          `materialReturns.${index}.restockLocationId`,
        );
      }
    }

    const groups = new Map<string, { materialIds: string[]; restock: MaterialRestock }>();
    for (const material of materials) {
      const entry = materialReturns.find((named) => named.materialId === material.id);
      const restock: MaterialRestock = entry ? restockTo(entry.restockLocationId) : { to: 'origin' };
      const key = restock.to === 'location' ? restock.locationId : restock.to;
      const group = groups.get(key) ?? { materialIds: [], restock };
      group.materialIds.push(material.id);
      groups.set(key, group);
    }
    return [...groups.values()];
  }

  // Returns the storage location reopened packing moves the packed stock to, or none when it stays where it waits
  private async planUnpackLocation(order: Order, dto: UndoOrderPackingDto): Promise<string | undefined> {
    if (dto.stock === UndoOrderPackingStockValues.KEEP) return undefined;
    if (!dto.locationId) {
      throw new BadRequestException({
        label: 'Location Needed',
        detail: 'Choose the storage location the packed stock moves back to.',
        errors: [{ field: 'locationId', message: 'Choose a location' }],
      });
    }
    await this.allocationsService.requireStorageLocation(
      order.siteId,
      dto.locationId,
      'locationId',
      'Choose an active storage location at this store to move the packed stock back to.',
    );
    return dto.locationId;
  }
}
