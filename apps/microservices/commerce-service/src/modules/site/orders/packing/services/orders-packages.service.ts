import type { PackageMaterialCandidateRowDto } from '@domain/inventory-items/dto/entity/package-material-candidate-row.dto';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import {
  type AreaPart,
  OrderAllocationsDomainService,
  restockTo,
} from '@domain/order-allocations/services/order-allocations.service';
import { orderPackageLabel } from '@domain/order-packages/dto/entity/order-package.dto';
import type { AddOrderPackageMaterialDto } from '@domain/order-packages/dto/request/add-order-package-material.dto';
import type { AddOrderPackageMaterialsDto } from '@domain/order-packages/dto/request/add-order-package-materials.dto';
import type { CreateOrderPackageDto } from '@domain/order-packages/dto/request/create-order-package.dto';
import type { DeleteOrderPackageDto } from '@domain/order-packages/dto/request/delete-order-package.dto';
import type { MoveOrderPackageDto } from '@domain/order-packages/dto/request/move-order-package.dto';
import type { RemoveOrderPackageMaterialDto } from '@domain/order-packages/dto/request/remove-order-package-material.dto';
import type { ReopenOrderPackageDto } from '@domain/order-packages/dto/request/reopen-order-package.dto';
import type { SealOrderPackageDto } from '@domain/order-packages/dto/request/seal-order-package.dto';
import type { UnpackOrderPackageItemDto } from '@domain/order-packages/dto/request/unpack-order-package-item.dto';
import type { UpdateOrderPackageMaterialDto } from '@domain/order-packages/dto/request/update-order-package-material.dto';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import type { VerifyOrderAllocationDto } from '@domain/orders/dto/request/verify-order-allocation.dto';
import { CANCELLED_STATUSES } from '@domain/orders/order-transitions';
import { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type Order, OrderShipmentStatusValues, OrderStatusValues } from '@/db/schema';
import { OrdersDamageService } from './orders-damage.service';

// The order's packages cross the package rows and the stock their material and contents take, so each change is
// composed here, in one transaction, while the order is locked
@Injectable()
export class OrdersPackagesService {
  private readonly logger = new Logger(OrdersPackagesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly damageService: OrdersDamageService,
  ) {}

  // Opens the order's next package, from a packaging type with its size and its material taken out of stock, or empty
  async createPackage(dto: CreateOrderPackageDto): Promise<CreateResponseDto<{ id: string; label: string }>> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Packages are made while the order is being packed.');
      const template = dto.packagingTypeId ? await this.packagesService.findTemplate(dto.packagingTypeId) : undefined;
      // Every material is checked before anything is written, so a shortage of one leaves no package behind
      const plans = await this.allocationsService.planMaterialStock(template?.materials ?? []);

      const pkg = await this.packagesService.create(order, template?.type);
      const materials = await this.packagesService.createTypeMaterials(pkg, template?.materials ?? []);
      for (const plan of plans) {
        const material = materials.find((made) => made.inventoryItemId === plan.inventoryItemId);
        if (material) await this.allocationsService.issueMaterialStock(order.id, material.id, plan.takes);
      }
      this.logger.log(`Order ${order.id} — package ${pkg.sequence} opened with ${materials.length} material(s)`);
      const label = orderPackageLabel(order.orderNumber, pkg.sequence);
      return { success: true, message: `Package ${label} created.`, data: { id: pkg.id, label } };
    });
  }

  // Puts so much of one packaging item into an open package, taking it out of stock
  async addPackageMaterial(dto: AddOrderPackageMaterialDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Material is added while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const pickItem = await this.allocationsService.requirePackagingItem(dto.inventoryItemId);
      const takes = await this.allocationsService.takePackagingStock(pickItem, dto.quantity);

      const material = await this.packagesService.addMaterial(pkg, dto.inventoryItemId, dto.quantity);
      await this.allocationsService.issueMaterialStock(order.id, material.id, takes);
      this.logger.log(`Order ${order.id} — package ${pkg.sequence} material ${dto.inventoryItemId} +${dto.quantity}`);
      return {
        success: true,
        message: `Material added to Package ${orderPackageLabel(order.orderNumber, pkg.sequence)}.`,
        data: { id: material.id },
      };
    });
  }

  // Puts every picked packaging item into an open package in one go, taking each out of stock, or none of them when
  // any cannot be added
  async addPackageMaterials(dto: AddOrderPackageMaterialsDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Material is added while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      // Every material is checked before anything is written, so one short item leaves the package as it was
      const plans = await this.allocationsService.planPickedMaterialStock(dto.items);

      for (const plan of plans) {
        const material = await this.packagesService.addMaterial(pkg, plan.inventoryItemId, plan.quantity);
        await this.allocationsService.issueMaterialStock(order.id, material.id, plan.takes);
      }
      this.logger.log(`Order ${order.id} — package ${pkg.sequence} +${plans.length} material(s)`);
      return {
        success: true,
        message: `${pluralize('material', plans.length, true)} added to Package ${orderPackageLabel(order.orderNumber, pkg.sequence)}.`,
      };
    });
  }

  // Changes how much of one material an open package takes: more is taken out of stock, less goes back to the
  // storage location named, or is written off as damage when it was wasted, latest taken first
  async updatePackageMaterial(dto: UpdateOrderPackageMaterialDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Material is changed while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const material = await this.packagesService.requireMaterial(pkg, dto.materialId);

      const message = `Material quantity in Package ${orderPackageLabel(order.orderNumber, pkg.sequence)} updated.`;
      const change = new Decimal(dto.quantity).minus(material.quantity);
      if (change.isZero()) return { success: true, message };
      if (change.greaterThan(0)) {
        const pickItem = await this.allocationsService.requirePackagingItem(material.inventoryItemId);
        const takes = await this.allocationsService.takePackagingStock(pickItem, change.toNumber());
        await this.allocationsService.issueMaterialStock(order.id, material.id, takes);
      } else {
        // A lower quantity takes material out, so the packer has to say where it goes: a location, or null for wasted
        if (dto.restockLocationId === undefined) {
          throw new BadRequestException({
            label: 'Restock Choice Needed',
            detail: 'Choose the location the removed material goes back to, or mark it wasted.',
            errors: [{ field: 'restockLocationId', message: 'Choose a location or wasted' }],
          });
        }
        await this.requireRestockLocation(order, dto.restockLocationId);
        await this.returnMaterial(order.id, [material.id], dto.restockLocationId, leCurrencyCode, change.negated());
      }
      await this.packagesService.setMaterialQuantity(material, dto.quantity);
      this.logger.log(`Order ${order.id} — package ${pkg.sequence} material ${material.id} set to ${dto.quantity}`);
      return { success: true, message };
    });
  }

  // Seals an open package with its weight and size
  async sealPackage(dto: SealOrderPackageDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Packages are sealed while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      await this.packagesService.seal(pkg, dto);
      return { success: true, message: `Package ${orderPackageLabel(order.orderNumber, pkg.sequence)} sealed.` };
    });
  }

  // Opens a sealed package again so what it holds can change
  async reopenPackage(dto: ReopenOrderPackageDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Packages are reopened while the order is being packed.');
      const pkg = await this.packagesService.requireForUpdate(dto.id, dto.packageId);
      await this.packagesService.reopen(pkg);
      return { success: true, message: `Package ${orderPackageLabel(order.orderNumber, pkg.sequence)} reopened.` };
    });
  }

  // Moves a packed package to another shipping area while it waits for its courier. Each allocation row it holds
  // moves with it; a row it shares with another package is split first, the other package keeping the row and its
  // area, and this package's part taking a copy in the new one
  async movePackage(dto: MoveOrderPackageDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requireAwaitingPickup(dto.id);
      const pkg = await this.packagesService.requireForUpdate(dto.id, dto.packageId);
      const label = orderPackageLabel(order.orderNumber, pkg.sequence);
      const from = pkg.shippingLocationId;
      if (!from) {
        throw new BadRequestException({
          label: "Package Can't Move",
          detail: `Package ${label} has no shipping area to move from.`,
        });
      }
      const to = await this.allocationsService.requireShippingLocation(dto.shippingLocationId);
      if (to.id === from) {
        throw new BadRequestException({
          label: 'Already There',
          detail: `Package ${label} already waits in ${to.name}. Choose another shipping location.`,
          errors: [{ field: 'shippingLocationId', message: 'Already in this area' }],
        });
      }

      const packages = await this.packagesService.findAllByOrderId(order.id);
      const items = await this.packagesService.findItems(packages.map((other) => other.id));
      const own = items.filter((item) => item.orderPackageId === pkg.id);
      const sum = (list: typeof items) => list.reduce((total, item) => total.plus(item.quantity), new Decimal(0));
      const parts: AreaPart[] = [];
      for (const allocationId of new Set(own.map((item) => item.allocationId))) {
        const sharing = items.filter((item) => item.allocationId === allocationId);
        // A shared row sits where this package waits; the other packages' part stays there first, keeping the row
        const staying = sum(sharing.filter((item) => item.orderPackageId !== pkg.id));
        if (staying.greaterThan(0)) parts.push({ allocationId, locationId: from, quantity: staying.toNumber() });
        const moving = sum(sharing.filter((item) => item.orderPackageId === pkg.id));
        parts.push({ allocationId, locationId: to.id, quantity: moving.toNumber() });
      }

      if (parts.length > 0) {
        const rows = await this.allocationsService.moveToAreas(order.id, parts);
        await this.packagesService.setItemAllocations(
          own.flatMap((item) => {
            const row = rows.find((placed) => placed.allocationId === item.allocationId && placed.locationId === to.id);
            return row && row.rowId !== item.allocationId ? [{ packageItemId: item.id, allocationId: row.rowId }] : [];
          }),
        );
      }
      await this.packagesService.setShippingLocations(new Map([[pkg.id, to.id]]));
      this.logger.log(`Order ${order.id} — package ${pkg.sequence} moved from ${from} to ${to.id}`);
      return { success: true, message: `Package ${label} moved to ${to.name}.` };
    });
  }

  // Checks one pick of the order, or packs it into the package named
  async verifyAllocation(dto: VerifyOrderAllocationDto): Promise<void> {
    if (!dto.packageId) return this.allocationsService.verify(dto.id, dto);
    return this.packIntoPackage(dto.id, dto.packageId, dto);
  }

  // Returns one page of the packaging material a package of the order can take, each with its free stock at the
  // order's store and how much the package already holds
  findPackageMaterialCandidatesTable(
    id: string,
    packageId: string,
    state: TableState,
  ): Promise<{ result: PackageMaterialCandidateRowDto[]; count: number }> {
    return this.inventoryItemsService.findPackageMaterialCandidatesForTable(id, packageId, state);
  }

  // Removes an empty open package, its material going back to the storage location named, or written off as damage
  // when it was wasted
  async deletePackage(dto: DeleteOrderPackageDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Packages are removed while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      this.packagesService.requireEmpty(pkg);
      await this.requireRestockLocation(order, dto.restockLocationId);
      await this.returnMaterial(
        order.id,
        await this.packagesService.findMaterialIds(pkg),
        dto.restockLocationId,
        leCurrencyCode,
      );
      await this.packagesService.delete(pkg);
      return { success: true, message: `Package ${orderPackageLabel(order.orderNumber, pkg.sequence)} deleted.` };
    });
  }

  // Takes one material out of an open package, all of it going back to the storage location named, or written off as
  // damage when it was wasted
  async removePackageMaterial(dto: RemoveOrderPackageMaterialDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Material is removed while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const material = await this.packagesService.requireMaterial(pkg, dto.materialId);
      await this.requireRestockLocation(order, dto.restockLocationId);
      await this.returnMaterial(order.id, [material.id], dto.restockLocationId, leCurrencyCode);
      await this.packagesService.deleteMaterial(pkg, material);
      return {
        success: true,
        message: `Material removed from Package ${orderPackageLabel(order.orderNumber, pkg.sequence)}.`,
      };
    });
  }

  // Takes order stock back out of an open package, so its pick is no longer verified
  async unpackItem(dto: UnpackOrderPackageItemDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const order = await this.requirePacking(dto.id, 'Items are taken out while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const item = await this.packagesService.requireItem(pkg, dto.packageItemId);
      await this.packagesService.deleteItem(pkg, item);
      await this.ordersRepository.setQuantAllocationVerified(item.allocationId, null);
      return {
        success: true,
        message: `Item taken out of Package ${orderPackageLabel(order.orderNumber, pkg.sequence)}.`,
      };
    });
  }

  // Packs one pick into an open package, verifying the pick once all of it is packed
  private async packIntoPackage(
    orderId: string,
    packageId: string,
    by: { code?: string; allocationId?: string; quantity?: number },
  ): Promise<void> {
    return this.database.runInTransaction(async () => {
      await this.requirePacking(orderId, 'Items are packed while the order is being packed.');
      const pkg = await this.packagesService.requireOpen(orderId, packageId);
      const packed = await this.packagesService.findPackedQuantities(orderId);
      const pick = await this.allocationsService.findPickToPack(orderId, packed, by);

      await this.packagesService.addItem(pkg, pick);
      if (pick.completes) await this.ordersRepository.setQuantAllocationVerified(pick.allocationId, new Date());
      this.logger.log(
        `Order ${orderId} — allocation ${pick.allocationId} x${pick.quantity} packed into package ${pkg.sequence}`,
      );
    });
  }

  // Puts material taken out of a package back on hand where it was named to go. Wasted material goes back into the
  // quant it left and is written off from there as damaged packaging, so the ledger shows what became of it
  private async returnMaterial(
    orderId: string,
    materialIds: string[],
    restockLocationId: string | null,
    leCurrencyCode: string,
    quantity?: Decimal,
  ): Promise<void> {
    const wasted = await this.allocationsService.returnMaterialStock(
      orderId,
      materialIds,
      restockTo(restockLocationId),
      quantity,
    );
    await this.damageService.writeOff(orderId, wasted, leCurrencyCode, 'packaging');
  }

  // Throws unless a chosen restock location can take material back at the order's store; null (wasted) passes
  private async requireRestockLocation(order: Order, locationId: string | null): Promise<void> {
    if (locationId) await this.allocationsService.requireStorageLocation(order.siteId, locationId);
  }

  // Locks the order so changes to its packages queue behind each other, throwing unless it is packed and its courier
  // has not taken it yet
  private async requireAwaitingPickup(orderId: string): Promise<Order> {
    const order = await this.ordersRepository.findByIdForUpdate(orderId);
    if (!order) throw new NotFoundException('Order not found.');
    if (CANCELLED_STATUSES.includes(order.status)) {
      throw new BadRequestException({ label: "Package Can't Move", detail: 'This order is cancelled.' });
    }
    if (order.shipmentStatus !== OrderShipmentStatusValues.PICKUP_PENDING) {
      throw new BadRequestException({
        label: "Package Can't Move",
        detail: 'Packages move between shipping areas once the order is packed and before the courier takes it.',
      });
    }
    return order;
  }

  // Locks the order so changes to its packages queue behind each other, throwing unless it is being packed
  private async requirePacking(orderId: string, detail: string): Promise<Order> {
    const order = await this.ordersRepository.findByIdForUpdate(orderId);
    if (!order) throw new NotFoundException('Order not found.');
    if (order.status !== OrderStatusValues.PACKING_IN_PROGRESS) {
      throw new BadRequestException({ label: 'Not Being Packed', detail });
    }
    return order;
  }
}
