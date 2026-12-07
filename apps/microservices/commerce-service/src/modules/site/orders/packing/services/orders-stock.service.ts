import {
  type MaterialRestock,
  OrderAllocationsDomainService,
  restockTo,
} from '@domain/order-allocations/services/order-allocations.service';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type { OrderDto } from '@domain/orders/dto/entity/order.dto';
import type { ChangeOrderAllocationDto } from '@domain/orders/dto/request/change-order-allocation.dto';
import type { CreateOrderDto } from '@domain/orders/dto/request/create-order.dto';
import type { DamagedOrderPickDto } from '@domain/orders/dto/request/damaged-order-pick.dto';
import type { OrderMaterialReturnDto } from '@domain/orders/dto/request/order-material-return.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type OrderShipmentStatus, OrderShipmentStatusValues, type OrderStatus, OrderStatusValues } from '@/db/schema';
import { OrdersDamageService } from './orders-damage.service';

// An order's changes that move stock: placing it sets stock aside, packing moves that stock to a shipping location,
// handing it over takes it out of stock, cancelling gives it up. Each change and its stock move share one transaction
@Injectable()
export class OrdersStockService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersService: OrdersDomainService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly damageService: OrdersDamageService,
  ) {}

  // Places the order and sets aside the stock it needs. An order the stock does not cover is still placed, with what
  // there is held for it
  async create(dto: CreateOrderDto, currencyCode: string): Promise<OrderDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.ordersService.create(dto, currencyCode);
      await this.allocationsService.allocate(order.id);
      return order;
    });
  }

  // Moves the order's status. Starting to pack sets aside whatever stock the order still lacks, so the pick list shows
  // all there is. An order nobody ships has no packed step of its own: it is packed and taken out of stock as it is
  // handed over, straight from the shelf. One cancelled before it left the store gives up what it held, its package
  // material going where each return names. Picks left unverified as packing ends are freed, and those named damaged
  // are written off
  async updateStatus(
    id: string,
    status: OrderStatus,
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
        await this.pack(id, damagedPicks, leCurrencyCode);
        await this.allocationsService.deduct(id);
      }
      const order = await this.ordersService.updateStatus(id, status);
      if (status === OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT) await this.release(id, returns);
      return order;
    });
  }

  // Moves the shipment's status. Marking it packed (pickup pending) moves its stock to the shipping location named,
  // where it waits, still held; the courier taking it (in transit) takes it out of stock; cancelling it gives the
  // stock up, its package material going where each return names
  async updateShipmentStatus(
    id: string,
    shipmentStatus: OrderShipmentStatus,
    damagedPicks: DamagedOrderPickDto[] = [],
    leCurrencyCode = '',
    shippingLocationId?: string,
    materialReturns: OrderMaterialReturnDto[] = [],
  ): Promise<OrderDto> {
    return this.database.runInTransaction(async () => {
      const returns =
        shipmentStatus === OrderShipmentStatusValues.CANCELLED
          ? await this.planMaterialReturns(id, materialReturns)
          : [];
      const order = await this.ordersService.updateShipmentStatus(id, shipmentStatus);
      if (shipmentStatus === OrderShipmentStatusValues.PICKUP_PENDING) {
        if (!shippingLocationId) {
          throw new BadRequestException({
            label: 'Shipping Location Needed',
            detail: 'Choose the shipping location the packed order waits in.',
            errors: [{ field: 'shippingLocationId', message: 'Choose a shipping location' }],
          });
        }
        await this.pack(id, damagedPicks, leCurrencyCode, shippingLocationId);
      }
      if (shipmentStatus === OrderShipmentStatusValues.IN_TRANSIT) await this.allocationsService.deduct(id);
      if (shipmentStatus === OrderShipmentStatusValues.CANCELLED) await this.release(id, returns);
      return order;
    });
  }

  // Sets the shipment status the courier reports. Once the courier has the parcel its packed stock is out of
  // stock, whichever report says so first. False when the report changed nothing
  async applyCourierStatus(id: string, shipmentStatus: OrderShipmentStatus): Promise<boolean> {
    return this.database.runInTransaction(async () => {
      const order = await this.ordersService.applyCourierStatus(id, shipmentStatus);
      if (!order) return false;
      await this.allocationsService.deduct(id);
      return true;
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

  // Packs the order's verified stock, then writes off the unverified picks named damaged
  private async pack(
    id: string,
    damagedPicks: DamagedOrderPickDto[],
    leCurrencyCode: string,
    shippingLocationId?: string,
  ): Promise<void> {
    const packages = await this.packagesService.findAllByOrderId(id);
    const packing =
      packages.length > 0
        ? {
            openSequence: packages.find((pkg) => !pkg.sealedAt)?.sequence,
            packed: await this.packagesService.findPackedQuantities(id),
          }
        : undefined;
    const { damaged, trims } = await this.allocationsService.pack(
      id,
      damagedPicks.map((pick) => pick.allocationId),
      shippingLocationId,
      packing,
    );
    await this.packagesService.trimItems(trims);
    await this.damageService.writeOff(
      id,
      damaged.map((stock) => ({
        ...stock,
        note: damagedPicks.find((pick) => pick.allocationId === stock.allocationId)?.note,
      })),
      leCurrencyCode,
    );
  }

  // Sends each package material where it was planned to go, gives up everything else the order held, then deletes
  // its packages
  private async release(id: string, returns: { materialIds: string[]; restock: MaterialRestock }[]): Promise<void> {
    for (const { materialIds, restock } of returns) {
      await this.allocationsService.returnMaterialStock(id, materialIds, restock);
    }
    await this.allocationsService.release(id);
    await this.packagesService.deleteAllByOrderId(id);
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
}
