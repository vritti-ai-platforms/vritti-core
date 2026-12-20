import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { DeliveryPackage, DeliveryPackageItem, DeliveryPackageMaterial, OutboundDelivery } from '@/db/schema';
import { DeliveryShippingPackingDto } from '../dto/entity/delivery-shipping-packing.dto';
import type { SealDeliveryPackageDto } from '../dto/request/seal-delivery-package.dto';
import {
  type DeliveryPackageMaterialRow,
  type DeliveryPackageRow,
  DeliveryPackagesDomainRepository,
  type PackagingTypeTemplate,
  type PackagingTypeTemplateItem,
} from '../repositories/delivery-packages.repository';

export interface PackagingTemplate {
  type: PackagingTypeTemplate;
  materials: PackagingTypeTemplateItem[];
}

export interface PackedItemTrim {
  allocationId: string;
  keep: number;
}

@Injectable()
export class DeliveryPackagesDomainService {
  private readonly logger = new Logger(DeliveryPackagesDomainService.name);

  constructor(private readonly repository: DeliveryPackagesDomainRepository) {}

  // Opens the delivery's next package, taking the packaging type's size when it is made from one
  async create(delivery: OutboundDelivery, type: PackagingTypeTemplate | undefined): Promise<DeliveryPackage> {
    return this.repository.create({
      outboundDeliveryId: delivery.id,
      siteId: delivery.siteId,
      sequence: await this.repository.findNextSequence(delivery.id),
      packagingTypeId: type?.id ?? null,
      length: type?.length ?? null,
      width: type?.width ?? null,
      height: type?.height ?? null,
    });
  }

  // Records the material a package takes from its packaging type
  async createTypeMaterials(
    pkg: DeliveryPackage,
    materials: PackagingTypeTemplateItem[],
  ): Promise<DeliveryPackageMaterial[]> {
    return this.repository.createMaterials(
      materials.map((material) => ({
        deliveryPackageId: pkg.id,
        inventoryItemId: material.inventoryItemId,
        quantity: material.quantity,
        fromType: true,
      })),
    );
  }

  // Adds so much of one packaging item to a package, on top of what it already has of it
  async addMaterial(
    pkg: DeliveryPackageRow,
    inventoryItemId: string,
    quantity: number,
  ): Promise<DeliveryPackageMaterial> {
    const existing = await this.repository.findMaterialOfItemForUpdate(pkg.id, inventoryItemId);
    if (existing) {
      await this.repository.setMaterialQuantity(existing.id, new Decimal(existing.quantity).plus(quantity).toNumber());
      return existing;
    }
    const [material] = await this.repository.createMaterials([
      { deliveryPackageId: pkg.id, inventoryItemId, quantity },
    ]);
    return material;
  }

  // Packs so much of a pick into a package, on top of what the package already holds of it
  async addItem(
    pkg: DeliveryPackageRow,
    pick: { allocationId: string; deliveryItemId: string; quantity: number },
  ): Promise<void> {
    await this.repository.addItem({
      deliveryPackageId: pkg.id,
      outboundDeliveryItemId: pick.deliveryItemId,
      deliveryAllocationId: pick.allocationId,
      quantity: pick.quantity,
    });
  }

  // Seals a package holding at least one item with its weight; a typed package keeps its size for sides not measured
  async seal(pkg: DeliveryPackageRow, seal: SealDeliveryPackageDto): Promise<void> {
    if (pkg.itemCount === 0) {
      throw new BadRequestException({
        label: 'Package Empty',
        detail: `Pack at least one item into Package ${pkg.sequence} before sealing it.`,
      });
    }

    const size = pkg.packagingTypeId
      ? { length: seal.length ?? pkg.length, width: seal.width ?? pkg.width, height: seal.height ?? pkg.height }
      : { length: seal.length ?? null, width: seal.width ?? null, height: seal.height ?? null };
    const unmeasured = (['length', 'width', 'height'] as const).filter((side) => size[side] === null);
    if (unmeasured.length > 0 && (pkg.packagingTypeId || unmeasured.length < 3)) {
      throw new BadRequestException({
        label: 'Size Incomplete',
        detail: pkg.packagingTypeId
          ? 'Enter the length, width and height of the package.'
          : 'Enter all of the length, width and height, or leave all three empty.',
        errors: unmeasured.map((side) => ({ field: side, message: 'Enter this side' })),
      });
    }

    await this.repository.update(pkg.id, { ...size, weightGrams: seal.weightGrams, sealedAt: new Date() });
    this.logger.log(`Order ${pkg.outboundDeliveryId} — package ${pkg.sequence} sealed at ${seal.weightGrams} g`);
  }

  // Opens a sealed package again, keeping its weight and size; an open one is left as it is
  async reopen(pkg: DeliveryPackageRow): Promise<void> {
    if (!pkg.sealedAt) return;
    await this.repository.update(pkg.id, { sealedAt: null });
    this.logger.log(`Order ${pkg.outboundDeliveryId} — package ${pkg.sequence} reopened`);
  }

  // Points each packed row at the allocation row its stock sits in once packed stock is split across shipping areas
  async setItemAllocations(moves: { packageItemId: string; allocationId: string }[]): Promise<void> {
    for (const move of moves) await this.repository.setItemAllocation(move.packageItemId, move.allocationId);
  }

  // Records the shipping area each package waits in for its courier
  async setShippingLocations(areaByPackage: Map<string, string>): Promise<void> {
    for (const [packageId, shippingLocationId] of areaByPackage) {
      await this.repository.update(packageId, { shippingLocationId });
    }
  }

  // Clears the shipping area of every package of the delivery, once its stock no longer waits there
  async clearShippingLocations(deliveryId: string): Promise<void> {
    await this.repository.clearShippingLocations(deliveryId);
  }

  // Sets the whole quantity of one material in a package
  async setMaterialQuantity(material: DeliveryPackageMaterial, quantity: number): Promise<void> {
    await this.repository.setMaterialQuantity(material.id, quantity);
  }

  // Cuts what the packages hold of each allocation down to what goes out of it, latest packed first
  async trimItems(trims: PackedItemTrim[]): Promise<void> {
    for (const { allocationId, keep } of trims) {
      const items = await this.repository.findItemsOfAllocationForUpdate(allocationId);
      let excess = items.reduce((total, item) => total.plus(item.quantity), new Decimal(0)).minus(keep);
      for (const item of items) {
        if (excess.lessThanOrEqualTo(0)) break;
        const cut = Decimal.min(excess, item.quantity);
        excess = excess.minus(cut);
        if (cut.equals(item.quantity)) await this.repository.deleteItem(item.id);
        else await this.repository.setItemQuantity(item.id, new Decimal(item.quantity).minus(cut).toNumber());
      }
    }
  }

  // Returns an active packaging type with the material one package of it takes
  async findTemplate(packagingTypeId: string): Promise<PackagingTemplate> {
    const type = await this.repository.findPackagingType(packagingTypeId);
    if (!type) throw new NotFoundException('Packaging type not found.');
    if (!type.isActive) {
      throw new BadRequestException({
        label: 'Packaging Type Inactive',
        detail: `${type.name} is no longer in use. Choose another packaging type.`,
        errors: [{ field: 'packagingTypeId', message: 'Packaging type inactive' }],
      });
    }
    return { type, materials: await this.repository.findPackagingTypeItems(type.id) };
  }

  // Returns the delivery's packages in sequence
  findAllByDeliveryId(deliveryId: string): Promise<DeliveryPackageRow[]> {
    return this.repository.findAllByDeliveryId(deliveryId);
  }

  // Returns the delivery's packages as a courier takes them: the sealed ones in sequence, and how many are still open
  async findForShipping(deliveryId: string): Promise<DeliveryShippingPackingDto> {
    return DeliveryShippingPackingDto.from(await this.repository.findAllByDeliveryId(deliveryId));
  }

  // Returns the delivery stock packed into the packages, in the delivery it was packed
  findItems(packageIds: string[]): Promise<DeliveryPackageItem[]> {
    return this.repository.findItems(packageIds);
  }

  // Returns the material in the packages with item name, SKU and stock unit symbol
  findMaterials(packageIds: string[]): Promise<DeliveryPackageMaterialRow[]> {
    return this.repository.findMaterials(packageIds);
  }

  // Returns the ids of a package's material rows
  findMaterialIds(pkg: DeliveryPackageRow): Promise<string[]> {
    return this.repository.findMaterialIds(pkg.id);
  }

  // Returns how much of each of the delivery's allocations is packed, summed over its packages
  findPackedQuantities(deliveryId: string): Promise<Map<string, number>> {
    return this.repository.findPackedQuantities(deliveryId);
  }

  // Returns the sequence of the first package holding some of an allocation, if any does
  findSequenceHolding(allocationId: string): Promise<number | undefined> {
    return this.repository.findSequenceHolding(allocationId);
  }

  // Loads a package of the delivery under lock, throwing when it is missing
  async requireForUpdate(deliveryId: string, packageId: string): Promise<DeliveryPackageRow> {
    const pkg = await this.repository.findForUpdate(deliveryId, packageId);
    if (!pkg) throw new NotFoundException('Package not found.');
    return pkg;
  }

  // Loads a package of the delivery under lock, throwing when it is missing or sealed
  async requireOpen(deliveryId: string, packageId: string): Promise<DeliveryPackageRow> {
    const pkg = await this.requireForUpdate(deliveryId, packageId);
    if (pkg.sealedAt) {
      throw new BadRequestException({
        label: 'Package Sealed',
        detail: `Reopen Package ${pkg.sequence} to change what it holds.`,
      });
    }
    return pkg;
  }

  // Loads one material row of a package under lock, throwing when it is gone
  async requireMaterial(pkg: DeliveryPackageRow, materialId: string): Promise<DeliveryPackageMaterial> {
    const material = await this.repository.findMaterialForUpdate(pkg.id, materialId);
    if (!material) throw new NotFoundException('This material is no longer in the package.');
    return material;
  }

  // Loads one packed row of a package under lock, throwing when it is gone
  async requireItem(pkg: DeliveryPackageRow, packageItemId: string): Promise<DeliveryPackageItem> {
    const item = await this.repository.findItemForUpdate(pkg.id, packageItemId);
    if (!item) throw new NotFoundException('This item is no longer in the package.');
    return item;
  }

  // Throws when the package still holds delivery stock
  requireEmpty(pkg: DeliveryPackageRow): void {
    if (pkg.itemCount > 0) {
      throw new BadRequestException({
        label: 'Package Not Empty',
        detail: `Take the items out of Package ${pkg.sequence} before removing it.`,
      });
    }
  }

  // Deletes a package once the stock its material took is returned or written off as wasted
  async delete(pkg: DeliveryPackageRow): Promise<void> {
    await this.repository.delete(pkg.id);
    this.logger.log(`Order ${pkg.outboundDeliveryId} — package ${pkg.sequence} removed`);
  }

  // Deletes one material row of a package once the stock it took is returned or written off as wasted
  async deleteMaterial(pkg: DeliveryPackageRow, material: DeliveryPackageMaterial): Promise<void> {
    await this.repository.deleteMaterial(material.id);
    this.logger.log(`Order ${pkg.outboundDeliveryId} — package ${pkg.sequence} material ${material.id} removed`);
  }

  // Takes one packed row out of its package
  async deleteItem(pkg: DeliveryPackageRow, item: DeliveryPackageItem): Promise<void> {
    await this.repository.deleteItem(item.id);
    this.logger.log(`Order ${pkg.outboundDeliveryId} — package ${pkg.sequence} item ${item.id} taken out`);
  }

  // Deletes every package of the delivery with what they hold, once the stock their material took is returned
  async deleteAllByDeliveryId(deliveryId: string): Promise<void> {
    await this.repository.deleteAllByDeliveryId(deliveryId);
  }
}
