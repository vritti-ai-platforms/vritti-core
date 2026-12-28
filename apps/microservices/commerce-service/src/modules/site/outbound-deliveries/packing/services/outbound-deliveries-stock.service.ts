import {
  type AreaPart,
  DeliveryAllocationsDomainService,
  type MaterialRestock,
  type PackOutcome,
  restockTo,
} from '@domain/delivery-allocations/services/delivery-allocations.service';
import type { DeliveryPackageRow } from '@domain/delivery-packages/repositories/delivery-packages.repository';
import { DeliveryPackagesDomainService } from '@domain/delivery-packages/services/delivery-packages.service';
import type { OutboundDeliveryDto } from '@domain/outbound-deliveries/dto/entity/outbound-delivery.dto';
import type { ChangeDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/change-delivery-allocation.dto';
import type { DamagedOutboundDeliveryPickDto } from '@domain/outbound-deliveries/dto/request/damaged-outbound-delivery-pick.dto';
import type { DeliveryPackageLocationDto } from '@domain/outbound-deliveries/dto/request/delivery-package-location.dto';
import type { OutboundDeliveryMaterialReturnDto } from '@domain/outbound-deliveries/dto/request/outbound-delivery-material-return.dto';
import {
  type UndoOutboundDeliveryPackingDto,
  UndoOutboundDeliveryPackingStockValues,
} from '@domain/outbound-deliveries/dto/request/undo-outbound-delivery-packing.dto';
import type { UndoOutboundDeliveryPickListDto } from '@domain/outbound-deliveries/dto/request/undo-outbound-delivery-pick-list.dto';
import type { WeighDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/weigh-delivery-allocation.dto';
import { OutboundDeliveryActionValues } from '@domain/outbound-deliveries/outbound-delivery-flow';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type DeliveryShipmentStatus,
  DeliveryShipmentStatusValues,
  OPEN_OUTBOUND_DELIVERY_STATUSES,
  type OutboundDelivery,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues,
} from '@/db/schema';
import { OrderDifferenceRefundsService } from '../../goods-issue/services/order-difference-refunds.service';
import { OutboundDeliveryGoodsIssueService } from '../../goods-issue/services/outbound-delivery-goods-issue.service';
import { OutboundDeliveriesDamageService } from './outbound-deliveries-damage.service';

interface ShippingAreas {
  shippingLocationId?: string;
  areaByPackage: Map<string, string>;
}

// A delivery's changes that move stock: starting to pack sets stock aside, packing moves that stock to a shipping
// location, its goods issue takes it out of stock, calling it off gives it up. Each change and its stock move share one
// transaction
@Injectable()
export class OutboundDeliveriesStockService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly allocationsService: DeliveryAllocationsDomainService,
    private readonly packagesService: DeliveryPackagesDomainService,
    private readonly damageService: OutboundDeliveriesDamageService,
    private readonly goodsIssueService: OutboundDeliveryGoodsIssueService,
    private readonly refundsService: OrderDifferenceRefundsService,
  ) {}

  // Moves the delivery's status. Starting to pack sets aside whatever stock it still lacks, so the pick list shows all
  // there is. One nobody ships has no packed step of its own: it is packed and taken out of stock as it is handed over,
  // straight from the shelf. Picks left unverified as packing ends are freed, and those named damaged are written off
  async updateStatus(
    id: string,
    status: OutboundDeliveryStatus,
    siteAddress: Address,
    damagedPicks: DamagedOutboundDeliveryPickDto[] = [],
    leCurrencyCode = '',
  ): Promise<OutboundDeliveryDto> {
    const updated = await this.database.runInTransaction(async () => {
      if (status === OutboundDeliveryStatusValues.PACKING) await this.allocationsService.allocate(id);
      if (status === OutboundDeliveryStatusValues.SHIPPED) {
        await this.pack(id, damagedPicks, leCurrencyCode, await this.packagesService.findAllByDeliveryId(id));
        await this.allocationsService.deduct(id);
      }
      const delivery = await this.deliveriesService.updateStatus(id, status);
      if (status === OutboundDeliveryStatusValues.SHIPPED)
        await this.goodsIssueService.record(delivery, null, siteAddress);
      return this.deliveriesService.toDto(await this.deliveriesService.findRowOrThrow(id));
    });
    if (status === OutboundDeliveryStatusValues.SHIPPED) await this.refundsService.refundOwed(id);
    return updated;
  }

  // Moves the shipment's status. Marking it packed (pickup pending) moves its stock to the shipping location named for
  // the whole delivery, or each package's stock to the area named for that package, where it waits, still held; our own
  // vehicle taking it (in transit) is its goods issue; delivered tells the customer's order
  async updateShipmentStatus(
    id: string,
    shipmentStatus: DeliveryShipmentStatus,
    siteAddress: Address,
    damagedPicks: DamagedOutboundDeliveryPickDto[] = [],
    leCurrencyCode = '',
    shippingLocationId?: string,
    packageLocations?: DeliveryPackageLocationDto[],
  ): Promise<OutboundDeliveryDto> {
    const updated = await this.database.runInTransaction(async () => {
      const before = await this.deliveriesService.findRowOrThrow(id);
      const delivery = await this.deliveriesService.updateShipmentStatus(id, shipmentStatus);
      if (shipmentStatus === DeliveryShipmentStatusValues.PICKUP_PENDING) {
        const packages = await this.packagesService.findAllByDeliveryId(id);
        const areas = await this.planShippingAreas(packages, shippingLocationId, packageLocations);
        await this.pack(id, damagedPicks, leCurrencyCode, packages, areas);
      }
      if (
        shipmentStatus === DeliveryShipmentStatusValues.IN_TRANSIT &&
        OPEN_OUTBOUND_DELIVERY_STATUSES.includes(before.status)
      ) {
        await this.allocationsService.deduct(id);
        await this.goodsIssueService.record(delivery, null, siteAddress);
      }
      if (shipmentStatus === DeliveryShipmentStatusValues.DELIVERED)
        await this.goodsIssueService.recordDelivered(delivery);
      return this.deliveriesService.toDto(await this.deliveriesService.findRowOrThrow(id));
    });
    if (shipmentStatus === DeliveryShipmentStatusValues.IN_TRANSIT) await this.refundsService.refundOwed(id);
    return updated;
  }

  // Sets the shipment status the courier reports on its booking. Once the courier has the parcel its packed stock is out
  // of stock, whichever report says so first, and its goods issue is recorded on that booking. False when the report
  // changed nothing
  async applyCourierStatus(
    id: string,
    shipmentStatus: DeliveryShipmentStatus,
    shipmentId: string,
    siteAddress: Address,
  ): Promise<boolean> {
    const changed = await this.database.runInTransaction(async () => {
      const before = await this.deliveriesService.findRowOrThrow(id);
      const delivery = await this.deliveriesService.applyCourierStatus(id, shipmentStatus);
      if (!delivery) return false;
      if (OPEN_OUTBOUND_DELIVERY_STATUSES.includes(before.status)) {
        await this.allocationsService.deduct(id);
        await this.goodsIssueService.record(delivery, shipmentId, siteAddress);
      }
      if (shipmentStatus === DeliveryShipmentStatusValues.DELIVERED)
        await this.goodsIssueService.recordDelivered(delivery);
      return true;
    });
    if (changed) await this.refundsService.refundOwed(id);
    return changed;
  }

  // Calls off a delivery that has not left, in the caller's transaction: its package material goes where each return
  // names, everything else it held is given up, and its packages are deleted
  async cancel(
    delivery: OutboundDelivery,
    materialReturns: OutboundDeliveryMaterialReturnDto[],
    leCurrencyCode: string,
  ): Promise<void> {
    const returns = await this.planMaterialReturns(delivery.id, materialReturns);
    await this.release(delivery.id, returns, leCurrencyCode);
    await this.deliveriesService.cancel(delivery);
  }

  // Takes a packing delivery back to waiting, deleting its packages and freeing its stock as a cancellation does
  async undoPickList(dto: UndoOutboundDeliveryPickListDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const delivery = await this.deliveriesService.requireUndoable(dto.id, OutboundDeliveryActionValues.UNDO_PICK_LIST);
    const returns = await this.planMaterialReturns(delivery.id, dto.materialReturns ?? []);
    return this.database.runInTransaction(async () => {
      const result = await this.deliveriesService.undoStep(delivery, OutboundDeliveryActionValues.UNDO_PICK_LIST);
      await this.release(delivery.id, returns, leCurrencyCode);
      return result;
    });
  }

  // Reopens packing of a delivery with no courier booked, keeping its packed stock held and its packages' contents
  async undoPacking(dto: UndoOutboundDeliveryPackingDto): Promise<SuccessResponseDto> {
    const delivery = await this.deliveriesService.requireUndoable(dto.id, OutboundDeliveryActionValues.UNDO_PACKING);
    const locationId = await this.planUnpackLocation(delivery, dto);
    return this.database.runInTransaction(async () => {
      const result = await this.deliveriesService.undoStep(delivery, OutboundDeliveryActionValues.UNDO_PACKING);
      await this.allocationsService.unpack(delivery.id, locationId);
      if (locationId && dto.clearShippingArea) await this.packagesService.clearShippingLocations(delivery.id);
      return result;
    });
  }

  // Moves one pick of the delivery to other stock of the same item. The stock picked before is freed, or written off
  // when it is damaged
  async changeAllocation(dto: ChangeDeliveryAllocationDto, leCurrencyCode: string): Promise<void> {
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

  // Sets what a pick of pieces weighs, correcting the stock when they were the last of their batch there
  async weighAllocation(dto: WeighDeliveryAllocationDto, leCurrencyCode: string): Promise<void> {
    return this.database.runInTransaction(async () => {
      const correction = await this.allocationsService.weigh(dto.id, dto.allocationId, dto.quantity);
      if (correction) await this.damageService.correctWeight(dto.id, correction, leCurrencyCode);
    });
  }

  // Packs the delivery's verified stock and sends it to its shipping areas, then writes off the unverified picks named
  // damaged
  private async pack(
    id: string,
    damagedPicks: DamagedOutboundDeliveryPickDto[],
    leCurrencyCode: string,
    packages: DeliveryPackageRow[],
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
  // each package's rows at the allocation row its stock now sits in. Packaging added to the whole delivery sits in no
  // package, so it waits with the first one
  private async moveToPackageAreas(
    id: string,
    packages: DeliveryPackageRow[],
    areaByPackage: Map<string, string>,
    packed: PackOutcome['packed'],
  ): Promise<void> {
    const items = await this.packagesService.findItems(packages.map((pkg) => pkg.id));
    const firstArea = areaByPackage.get(packages[0].id);
    const parts: AreaPart[] = [];
    for (const { allocationId, quantity } of packed) {
      const own = items.filter((item) => item.deliveryAllocationId === allocationId);
      if (own.length === 0 && firstArea) parts.push({ allocationId, locationId: firstArea, quantity });
      for (const item of own) {
        const locationId = areaByPackage.get(item.deliveryPackageId);
        if (locationId) parts.push({ allocationId, locationId, quantity: item.quantity });
      }
    }

    const rows = await this.allocationsService.moveToAreas(id, parts);
    await this.packagesService.setItemAllocations(
      items.flatMap((item) => {
        const locationId = areaByPackage.get(item.deliveryPackageId);
        const row = rows.find(
          (placed) => placed.allocationId === item.deliveryAllocationId && placed.locationId === locationId,
        );
        return row && row.rowId !== item.deliveryAllocationId
          ? [{ packageItemId: item.id, allocationId: row.rowId }]
          : [];
      }),
    );
  }

  // Sends each package material where it was planned to go, writing off what was named wasted, gives up everything
  // else the delivery held, then deletes its packages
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
    await this.packagesService.deleteAllByDeliveryId(id);
  }

  // Checks where the packed delivery waits: one shipping location for the whole delivery, every package taking it, or
  // one area named for each package, exactly once each
  private async planShippingAreas(
    packages: DeliveryPackageRow[],
    shippingLocationId: string | undefined,
    packageLocations: DeliveryPackageLocationDto[] | undefined,
  ): Promise<ShippingAreas> {
    if (shippingLocationId && packageLocations) {
      throw new BadRequestException({
        label: 'Choose One Way',
        detail: 'Choose one shipping location for the whole delivery or one for each package, not both.',
        errors: [{ field: 'packageLocations', message: 'Choose one way' }],
      });
    }
    if (shippingLocationId) {
      return { shippingLocationId, areaByPackage: new Map(packages.map((pkg) => [pkg.id, shippingLocationId])) };
    }
    if (!packageLocations || packages.length === 0) {
      throw new BadRequestException({
        label: 'Shipping Location Needed',
        detail: 'Choose the shipping location the packed delivery waits in.',
        errors: [{ field: 'shippingLocationId', message: 'Choose a shipping location' }],
      });
    }

    const named = new Set(packageLocations.map((entry) => entry.packageId));
    if (packageLocations.length !== packages.length || packages.some((pkg) => !named.has(pkg.id))) {
      throw new BadRequestException({
        label: 'Every Package Needs an Area',
        detail: 'Choose a shipping area for each package of the outbound delivery, once each.',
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

  // Checks the returns named and groups every package material of the delivery by where it goes: as named, or back
  // into the quant it left when not named
  private async planMaterialReturns(
    id: string,
    materialReturns: OutboundDeliveryMaterialReturnDto[],
  ): Promise<{ materialIds: string[]; restock: MaterialRestock }[]> {
    const packages = await this.packagesService.findAllByDeliveryId(id);
    const materials = await this.packagesService.findMaterials(packages.map((pkg) => pkg.id));
    const siteId = packages[0]?.siteId;
    for (const [index, entry] of materialReturns.entries()) {
      if (!siteId || !materials.some((material) => material.id === entry.materialId)) {
        throw new NotFoundException("A material named for return is no longer in the delivery's packages.");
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
  private async planUnpackLocation(
    delivery: OutboundDelivery,
    dto: UndoOutboundDeliveryPackingDto,
  ): Promise<string | undefined> {
    if (dto.stock === UndoOutboundDeliveryPackingStockValues.KEEP) return undefined;
    if (!dto.locationId) {
      throw new BadRequestException({
        label: 'Location Needed',
        detail: 'Choose the storage location the packed stock moves back to.',
        errors: [{ field: 'locationId', message: 'Choose a location' }],
      });
    }
    await this.allocationsService.requireStorageLocation(
      delivery.siteId,
      dto.locationId,
      'locationId',
      'Choose an active storage location at this store to move the packed stock back to.',
    );
    return dto.locationId;
  }
}
