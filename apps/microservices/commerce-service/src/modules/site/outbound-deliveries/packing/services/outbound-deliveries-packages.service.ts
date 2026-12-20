import { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import {
  type AreaPart,
  DeliveryAllocationsDomainService,
  restockTo,
} from '@domain/delivery-allocations/services/delivery-allocations.service';
import { deliveryPackageLabel } from '@domain/delivery-packages/dto/entity/delivery-package.dto';
import type { AddDeliveryPackageMaterialDto } from '@domain/delivery-packages/dto/request/add-delivery-package-material.dto';
import type { AddDeliveryPackageMaterialsDto } from '@domain/delivery-packages/dto/request/add-delivery-package-materials.dto';
import type { CreateDeliveryPackageDto } from '@domain/delivery-packages/dto/request/create-delivery-package.dto';
import type { DeleteDeliveryPackageDto } from '@domain/delivery-packages/dto/request/delete-delivery-package.dto';
import type { MoveDeliveryPackageDto } from '@domain/delivery-packages/dto/request/move-delivery-package.dto';
import type { RemoveDeliveryPackageMaterialDto } from '@domain/delivery-packages/dto/request/remove-delivery-package-material.dto';
import type { ReopenDeliveryPackageDto } from '@domain/delivery-packages/dto/request/reopen-delivery-package.dto';
import type { SealDeliveryPackageDto } from '@domain/delivery-packages/dto/request/seal-delivery-package.dto';
import type { UnpackDeliveryPackageItemDto } from '@domain/delivery-packages/dto/request/unpack-delivery-package-item.dto';
import type { UpdateDeliveryPackageMaterialDto } from '@domain/delivery-packages/dto/request/update-delivery-package-material.dto';
import { DeliveryPackagesDomainService } from '@domain/delivery-packages/services/delivery-packages.service';
import type { PackageMaterialCandidateRowDto } from '@domain/inventory-items/dto/entity/package-material-candidate-row.dto';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import type { VerifyDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/verify-delivery-allocation.dto';
import { OutboundDeliveriesDomainRepository } from '@domain/outbound-deliveries/repositories/outbound-deliveries.repository';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { DeliveryShipmentStatusValues, type OutboundDelivery, OutboundDeliveryStatusValues } from '@/db/schema';
import { OutboundDeliveriesDamageService } from './outbound-deliveries-damage.service';

// The delivery's packages cross the package rows and the stock their material and contents take, so each change is
// composed here, in one transaction, while the delivery is locked
@Injectable()
export class OutboundDeliveriesPackagesService {
  private readonly logger = new Logger(OutboundDeliveriesPackagesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly deliveriesRepository: OutboundDeliveriesDomainRepository,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
    private readonly packagesService: DeliveryPackagesDomainService,
    private readonly allocationsService: DeliveryAllocationsDomainService,
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly damageService: OutboundDeliveriesDamageService,
  ) {}

  // Opens the delivery's next package, from a packaging type with its size and its material taken out of stock, or empty
  async createPackage(dto: CreateDeliveryPackageDto): Promise<CreateResponseDto<{ id: string; label: string }>> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Packages are made while the delivery is being packed.');
      const template = dto.packagingTypeId ? await this.packagesService.findTemplate(dto.packagingTypeId) : undefined;
      // Every material is checked before anything is written, so a shortage of one leaves no package behind
      const plans = await this.allocationsService.planMaterialStock(template?.materials ?? []);

      const pkg = await this.packagesService.create(delivery, template?.type);
      const materials = await this.packagesService.createTypeMaterials(pkg, template?.materials ?? []);
      for (const plan of plans) {
        const material = materials.find((made) => made.inventoryItemId === plan.inventoryItemId);
        if (material) await this.allocationsService.issueMaterialStock(delivery.id, material.id, plan.takes);
      }
      this.logger.log(
        `Outbound delivery ${delivery.deliveryNumber} — package ${pkg.sequence} opened with ${materials.length} material(s)`,
      );
      const label = deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence);
      return { success: true, message: `Package ${label} created.`, data: { id: pkg.id, label } };
    });
  }

  // Puts so much of one packaging item into an open package, taking it out of stock
  async addPackageMaterial(dto: AddDeliveryPackageMaterialDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Material is added while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const pickItem = await this.allocationsService.requirePackagingItem(dto.inventoryItemId);
      const takes = await this.allocationsService.takePackagingStock(pickItem, dto.quantity);

      const material = await this.packagesService.addMaterial(pkg, dto.inventoryItemId, dto.quantity);
      await this.allocationsService.issueMaterialStock(delivery.id, material.id, takes);
      this.logger.log(
        `Outbound delivery ${delivery.deliveryNumber} — package ${pkg.sequence} material ${dto.inventoryItemId} +${dto.quantity}`,
      );
      return {
        success: true,
        message: `Material added to Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)}.`,
        data: { id: material.id },
      };
    });
  }

  // Puts every picked packaging item into an open package in one go, taking each out of stock, or none of them when
  // any cannot be added
  async addPackageMaterials(dto: AddDeliveryPackageMaterialsDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Material is added while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      // Every material is checked before anything is written, so one short item leaves the package as it was
      const plans = await this.allocationsService.planPickedMaterialStock(dto.items);

      for (const plan of plans) {
        const material = await this.packagesService.addMaterial(pkg, plan.inventoryItemId, plan.quantity);
        await this.allocationsService.issueMaterialStock(delivery.id, material.id, plan.takes);
      }
      this.logger.log(`Delivery ${delivery.deliveryNumber} — package ${pkg.sequence} +${plans.length} material(s)`);
      return {
        success: true,
        message: `${pluralize('material', plans.length, true)} added to Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)}.`,
      };
    });
  }

  // Changes how much of one material an open package takes: more is taken out of stock, less goes back to the
  // storage location named, or is written off as damage when it was wasted, latest taken first
  async updatePackageMaterial(
    dto: UpdateDeliveryPackageMaterialDto,
    leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Material is changed while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const material = await this.packagesService.requireMaterial(pkg, dto.materialId);

      const message = `Material quantity in Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)} updated.`;
      const change = new Decimal(dto.quantity).minus(material.quantity);
      if (change.isZero()) return { success: true, message };
      if (change.greaterThan(0)) {
        const pickItem = await this.allocationsService.requirePackagingItem(material.inventoryItemId);
        const takes = await this.allocationsService.takePackagingStock(pickItem, change.toNumber());
        await this.allocationsService.issueMaterialStock(delivery.id, material.id, takes);
      } else {
        // A lower quantity takes material out, so the packer has to say where it goes: a location, or null for wasted
        if (dto.restockLocationId === undefined) {
          throw new BadRequestException({
            label: 'Restock Choice Needed',
            detail: 'Choose the location the removed material goes back to, or mark it wasted.',
            errors: [{ field: 'restockLocationId', message: 'Choose a location or wasted' }],
          });
        }
        await this.requireRestockLocation(delivery, dto.restockLocationId);
        await this.returnMaterial(delivery.id, [material.id], dto.restockLocationId, leCurrencyCode, change.negated());
      }
      await this.packagesService.setMaterialQuantity(material, dto.quantity);
      this.logger.log(
        `Outbound delivery ${delivery.deliveryNumber} — package ${pkg.sequence} material ${material.id} set to ${dto.quantity}`,
      );
      return { success: true, message };
    });
  }

  // Seals an open package with its weight and size
  async sealPackage(dto: SealDeliveryPackageDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Packages are sealed while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      await this.packagesService.seal(pkg, dto);
      return {
        success: true,
        message: `Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)} sealed.`,
      };
    });
  }

  // Opens a sealed package again so what it holds can change
  async reopenPackage(dto: ReopenDeliveryPackageDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Packages are reopened while the delivery is being packed.');
      const pkg = await this.packagesService.requireForUpdate(dto.id, dto.packageId);
      await this.packagesService.reopen(pkg);
      return {
        success: true,
        message: `Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)} reopened.`,
      };
    });
  }

  // Moves a packed package to another shipping area while it waits for its courier. Each allocation row it holds
  // moves with it; a row it shares with another package is split first, the other package keeping the row and its
  // area, and this package's part taking a copy in the new one
  async movePackage(dto: MoveDeliveryPackageDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requireAwaitingPickup(dto.id);
      const pkg = await this.packagesService.requireForUpdate(dto.id, dto.packageId);
      const label = deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence);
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

      const packages = await this.packagesService.findAllByDeliveryId(delivery.id);
      const items = await this.packagesService.findItems(packages.map((other) => other.id));
      const own = items.filter((item) => item.deliveryPackageId === pkg.id);
      const sum = (list: typeof items) => list.reduce((total, item) => total.plus(item.quantity), new Decimal(0));
      const parts: AreaPart[] = [];
      for (const allocationId of new Set(own.map((item) => item.deliveryAllocationId))) {
        const sharing = items.filter((item) => item.deliveryAllocationId === allocationId);
        // A shared row sits where this package waits; the other packages' part stays there first, keeping the row
        const staying = sum(sharing.filter((item) => item.deliveryPackageId !== pkg.id));
        if (staying.greaterThan(0)) parts.push({ allocationId, locationId: from, quantity: staying.toNumber() });
        const moving = sum(sharing.filter((item) => item.deliveryPackageId === pkg.id));
        parts.push({ allocationId, locationId: to.id, quantity: moving.toNumber() });
      }

      if (parts.length > 0) {
        const rows = await this.allocationsService.moveToAreas(delivery.id, parts);
        await this.packagesService.setItemAllocations(
          own.flatMap((item) => {
            const row = rows.find(
              (placed) => placed.allocationId === item.deliveryAllocationId && placed.locationId === to.id,
            );
            return row && row.rowId !== item.deliveryAllocationId
              ? [{ packageItemId: item.id, allocationId: row.rowId }]
              : [];
          }),
        );
      }
      await this.packagesService.setShippingLocations(new Map([[pkg.id, to.id]]));
      this.logger.log(`Delivery ${delivery.deliveryNumber} — package ${pkg.sequence} moved from ${from} to ${to.id}`);
      return { success: true, message: `Package ${label} moved to ${to.name}.` };
    });
  }

  // Checks one pick of the delivery, or packs it into the package named
  async verifyAllocation(dto: VerifyDeliveryAllocationDto): Promise<void> {
    if (!dto.packageId) return this.allocationsService.verify(dto.id, dto);
    return this.packIntoPackage(dto.id, dto.packageId, dto);
  }

  // Returns one page of the packaging material a package of the delivery can take, each with its free stock at the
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
  async deletePackage(dto: DeleteDeliveryPackageDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Packages are removed while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      this.packagesService.requireEmpty(pkg);
      await this.requireRestockLocation(delivery, dto.restockLocationId);
      await this.returnMaterial(
        delivery.id,
        await this.packagesService.findMaterialIds(pkg),
        dto.restockLocationId,
        leCurrencyCode,
      );
      await this.packagesService.delete(pkg);
      return {
        success: true,
        message: `Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)} deleted.`,
      };
    });
  }

  // Takes one material out of an open package, all of it going back to the storage location named, or written off as
  // damage when it was wasted
  async removePackageMaterial(
    dto: RemoveDeliveryPackageMaterialDto,
    leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Material is removed while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const material = await this.packagesService.requireMaterial(pkg, dto.materialId);
      await this.requireRestockLocation(delivery, dto.restockLocationId);
      await this.returnMaterial(delivery.id, [material.id], dto.restockLocationId, leCurrencyCode);
      await this.packagesService.deleteMaterial(pkg, material);
      return {
        success: true,
        message: `Material removed from Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)}.`,
      };
    });
  }

  // Takes delivery stock back out of an open package, so its pick is no longer verified
  async unpackItem(dto: UnpackDeliveryPackageItemDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const delivery = await this.requirePacking(dto.id, 'Items are taken out while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(dto.id, dto.packageId);
      const item = await this.packagesService.requireItem(pkg, dto.packageItemId);
      await this.packagesService.deleteItem(pkg, item);
      await this.allocationsRepository.setVerified(item.deliveryAllocationId, null);
      return {
        success: true,
        message: `Item taken out of Package ${deliveryPackageLabel(delivery.deliveryNumber, pkg.sequence)}.`,
      };
    });
  }

  // Packs one pick into an open package, verifying the pick once all of it is packed
  private async packIntoPackage(
    deliveryId: string,
    packageId: string,
    by: { code?: string; allocationId?: string; quantity?: number },
  ): Promise<void> {
    return this.database.runInTransaction(async () => {
      await this.requirePacking(deliveryId, 'Items are packed while the delivery is being packed.');
      const pkg = await this.packagesService.requireOpen(deliveryId, packageId);
      const packed = await this.packagesService.findPackedQuantities(deliveryId);
      const pick = await this.allocationsService.findPickToPack(deliveryId, packed, by);

      await this.packagesService.addItem(pkg, pick);
      if (pick.completes) await this.allocationsRepository.setVerified(pick.allocationId, new Date());
      this.logger.log(
        `Outbound delivery ${deliveryId} — allocation ${pick.allocationId} x${pick.quantity} packed into package ${pkg.sequence}`,
      );
    });
  }

  // Puts material taken out of a package back on hand where it was named to go. Wasted material goes back into the
  // quant it left and is written off from there as damaged packaging, so the ledger shows what became of it
  private async returnMaterial(
    deliveryId: string,
    materialIds: string[],
    restockLocationId: string | null,
    leCurrencyCode: string,
    quantity?: Decimal,
  ): Promise<void> {
    const wasted = await this.allocationsService.returnMaterialStock(
      deliveryId,
      materialIds,
      restockTo(restockLocationId),
      quantity,
    );
    await this.damageService.writeOff(deliveryId, wasted, leCurrencyCode, 'packaging');
  }

  // Throws unless a chosen restock location can take material back at the delivery's site; null (wasted) passes
  private async requireRestockLocation(delivery: OutboundDelivery, locationId: string | null): Promise<void> {
    if (locationId) await this.allocationsService.requireStorageLocation(delivery.siteId, locationId);
  }

  // Locks the delivery so changes to its packages queue behind each other, throwing unless it is packed and its courier
  // has not taken it yet
  private async requireAwaitingPickup(deliveryId: string): Promise<OutboundDelivery> {
    const delivery = await this.deliveriesRepository.findByIdForUpdate(deliveryId);
    if (!delivery) throw new NotFoundException('Delivery not found.');
    if (delivery.shipmentStatus !== DeliveryShipmentStatusValues.PICKUP_PENDING) {
      throw new BadRequestException({
        label: "Package Can't Move",
        detail:
          'Packages move between shipping areas once the outbound delivery is packed and before the courier takes it.',
      });
    }
    return delivery;
  }

  // Locks the delivery so changes to its packages queue behind each other, throwing unless it is being packed
  private async requirePacking(deliveryId: string, detail: string): Promise<OutboundDelivery> {
    const delivery = await this.deliveriesRepository.findByIdForUpdate(deliveryId);
    if (!delivery) throw new NotFoundException('Delivery not found.');
    if (delivery.status !== OutboundDeliveryStatusValues.PACKING) {
      throw new BadRequestException({ label: 'Not Being Packed', detail });
    }
    return delivery;
  }
}
