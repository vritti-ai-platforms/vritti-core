import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type DeliveryPackage,
  type DeliveryPackageItem,
  type DeliveryPackageMaterial,
  deliveryPackageItems,
  deliveryPackageMaterials,
  deliveryPackages,
  inventoryItems,
  locations,
  type NewDeliveryPackageItem,
  type NewDeliveryPackageMaterial,
  packagingTypeItems,
  packagingTypes,
  uom,
} from '@/db/schema';

export type DeliveryPackageRow = DeliveryPackage & {
  packagingTypeName: string | null;
  shippingLocationName: string | null;
  itemCount: number;
};

export interface DeliveryPackageMaterialRow {
  id: string;
  deliveryPackageId: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  quantity: number;
  uomSymbol: string | null;
  allowDecimal: boolean | null;
  fromType: boolean;
}

export interface PackagingTypeTemplate {
  id: string;
  name: string;
  length: number;
  width: number;
  height: number;
  isActive: boolean;
}

export interface PackagingTypeTemplateItem {
  inventoryItemId: string;
  name: string;
  quantity: number;
}

@Injectable()
export class DeliveryPackagesDomainRepository extends PrimaryBaseRepository<typeof deliveryPackages> {
  constructor(database: PrimaryDatabaseService) {
    super(database, deliveryPackages);
  }

  // Records material put into a package
  async createMaterials(data: NewDeliveryPackageMaterial[]): Promise<DeliveryPackageMaterial[]> {
    if (data.length === 0) return [];
    return this.db.insert(deliveryPackageMaterials).values(data).returning() as Promise<DeliveryPackageMaterial[]>;
  }

  // Packs so much of an allocation into a package, adding to what the package already holds of it
  async addItem(data: NewDeliveryPackageItem): Promise<void> {
    await this.db
      .insert(deliveryPackageItems)
      .values(data)
      .onConflictDoUpdate({
        target: [deliveryPackageItems.deliveryPackageId, deliveryPackageItems.deliveryAllocationId],
        set: { quantity: sql`${deliveryPackageItems.quantity} + excluded.quantity` },
      });
  }

  // Changes how much of an item a package's material holds
  async setMaterialQuantity(id: string, quantity: number): Promise<void> {
    await this.db.update(deliveryPackageMaterials).set({ quantity }).where(eq(deliveryPackageMaterials.id, id));
  }

  // Changes how much of an allocation a package holds
  async setItemQuantity(id: string, quantity: number): Promise<void> {
    await this.db.update(deliveryPackageItems).set({ quantity }).where(eq(deliveryPackageItems.id, id));
  }

  // Points a packed row at the allocation row its stock now sits in
  async setItemAllocation(id: string, allocationId: string): Promise<void> {
    await this.db
      .update(deliveryPackageItems)
      .set({ deliveryAllocationId: allocationId })
      .where(eq(deliveryPackageItems.id, id));
  }

  // Clears the shipping area of every package of the delivery
  async clearShippingLocations(deliveryId: string): Promise<void> {
    await this.updateMany(this.beingPacked(deliveryId), { shippingLocationId: null });
  }

  // Returns one package of the delivery with its type name and item count, locked for the caller's transaction
  async findForUpdate(deliveryId: string, id: string): Promise<DeliveryPackageRow | undefined> {
    const rows = await this.db
      .select(this.selection())
      .from(deliveryPackages)
      .where(and(eq(deliveryPackages.id, id), eq(deliveryPackages.outboundDeliveryId, deliveryId)))
      .for('update', { of: deliveryPackages });
    return rows[0];
  }

  // Returns the delivery's packages with their type names and item counts, in sequence
  findAllByDeliveryId(deliveryId: string): Promise<DeliveryPackageRow[]> {
    return this.findAllWithSelect<DeliveryPackageRow>({
      select: this.selection(),
      where: eq(deliveryPackages.outboundDeliveryId, deliveryId),
      orderBy: [asc(deliveryPackages.sequence)],
    });
  }

  // Returns the sequence the delivery's next package takes
  async findNextSequence(deliveryId: string): Promise<number> {
    const [row] = await this.db
      .select({ next: sql<number>`coalesce(max(${deliveryPackages.sequence}), 0) + 1`.mapWith(Number) })
      .from(deliveryPackages)
      .where(eq(deliveryPackages.outboundDeliveryId, deliveryId));
    return row?.next ?? 1;
  }

  // Returns the sequence of the first package holding some of an allocation, if any does
  async findSequenceHolding(allocationId: string): Promise<number | undefined> {
    const [row] = await this.db
      .select({ sequence: deliveryPackages.sequence })
      .from(deliveryPackageItems)
      .innerJoin(deliveryPackages, eq(deliveryPackageItems.deliveryPackageId, deliveryPackages.id))
      .where(eq(deliveryPackageItems.deliveryAllocationId, allocationId))
      .orderBy(asc(deliveryPackages.sequence))
      .limit(1);
    return row?.sequence;
  }

  // Returns a packaging type a package is made from, with its size
  async findPackagingType(id: string): Promise<PackagingTypeTemplate | undefined> {
    const [row] = await this.db
      .select({
        id: packagingTypes.id,
        name: packagingTypes.name,
        length: packagingTypes.length,
        width: packagingTypes.width,
        height: packagingTypes.height,
        isActive: packagingTypes.isActive,
      })
      .from(packagingTypes)
      .where(eq(packagingTypes.id, id))
      .limit(1);
    return row;
  }

  // Returns the packaging items a packaging type is made of, with how much of each
  findPackagingTypeItems(packagingTypeId: string): Promise<PackagingTypeTemplateItem[]> {
    return this.db
      .select({
        inventoryItemId: packagingTypeItems.inventoryItemId,
        name: inventoryItems.name,
        quantity: packagingTypeItems.quantity,
      })
      .from(packagingTypeItems)
      .innerJoin(inventoryItems, eq(packagingTypeItems.inventoryItemId, inventoryItems.id))
      .where(eq(packagingTypeItems.packagingTypeId, packagingTypeId))
      .orderBy(asc(inventoryItems.name), asc(packagingTypeItems.id));
  }

  // Returns the material in the packages with item name, SKU, stock unit symbol and whether that unit allows decimals, by item name
  async findMaterials(packageIds: string[]): Promise<DeliveryPackageMaterialRow[]> {
    if (packageIds.length === 0) return [];
    return this.db
      .select({
        id: deliveryPackageMaterials.id,
        deliveryPackageId: deliveryPackageMaterials.deliveryPackageId,
        inventoryItemId: deliveryPackageMaterials.inventoryItemId,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        quantity: deliveryPackageMaterials.quantity,
        uomSymbol: uom.symbol,
        allowDecimal: uom.allowDecimal,
        fromType: deliveryPackageMaterials.fromType,
      })
      .from(deliveryPackageMaterials)
      .innerJoin(inventoryItems, eq(deliveryPackageMaterials.inventoryItemId, inventoryItems.id))
      .leftJoin(uom, eq(inventoryItems.uomId, uom.id))
      .where(inArray(deliveryPackageMaterials.deliveryPackageId, packageIds))
      .orderBy(asc(inventoryItems.name), asc(deliveryPackageMaterials.id));
  }

  // Returns one material row of a package, locked for the caller's transaction
  async findMaterialForUpdate(packageId: string, id: string): Promise<DeliveryPackageMaterial | undefined> {
    const rows = await this.db
      .select()
      .from(deliveryPackageMaterials)
      .where(and(eq(deliveryPackageMaterials.id, id), eq(deliveryPackageMaterials.deliveryPackageId, packageId)))
      .for('update');
    return rows[0];
  }

  // Returns a package's material row of one item, locked for the caller's transaction
  async findMaterialOfItemForUpdate(
    packageId: string,
    inventoryItemId: string,
  ): Promise<DeliveryPackageMaterial | undefined> {
    const rows = await this.db
      .select()
      .from(deliveryPackageMaterials)
      .where(
        and(
          eq(deliveryPackageMaterials.deliveryPackageId, packageId),
          eq(deliveryPackageMaterials.inventoryItemId, inventoryItemId),
        ),
      )
      .for('update');
    return rows[0];
  }

  // Returns the ids of a package's material rows
  async findMaterialIds(packageId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: deliveryPackageMaterials.id })
      .from(deliveryPackageMaterials)
      .where(eq(deliveryPackageMaterials.deliveryPackageId, packageId));
    return rows.map((row) => row.id);
  }

  // Returns the delivery stock packed into the packages, in the delivery it was packed
  async findItems(packageIds: string[]): Promise<DeliveryPackageItem[]> {
    if (packageIds.length === 0) return [];
    return this.db
      .select()
      .from(deliveryPackageItems)
      .where(inArray(deliveryPackageItems.deliveryPackageId, packageIds))
      .orderBy(asc(deliveryPackageItems.createdAt), asc(deliveryPackageItems.id));
  }

  // Returns the packed rows of one allocation, latest first, locked for the caller's transaction
  async findItemsOfAllocationForUpdate(allocationId: string): Promise<DeliveryPackageItem[]> {
    return this.db
      .select()
      .from(deliveryPackageItems)
      .where(eq(deliveryPackageItems.deliveryAllocationId, allocationId))
      .orderBy(desc(deliveryPackageItems.createdAt), desc(deliveryPackageItems.id))
      .for('update');
  }

  // Returns one packed row of a package, locked for the caller's transaction
  async findItemForUpdate(packageId: string, id: string): Promise<DeliveryPackageItem | undefined> {
    const rows = await this.db
      .select()
      .from(deliveryPackageItems)
      .where(and(eq(deliveryPackageItems.id, id), eq(deliveryPackageItems.deliveryPackageId, packageId)))
      .for('update');
    return rows[0];
  }

  // Returns how much of each of the delivery's allocations is packed, summed over its packages
  async findPackedQuantities(deliveryId: string): Promise<Map<string, number>> {
    const rows = await this.db
      .select({
        allocationId: deliveryPackageItems.deliveryAllocationId,
        quantity: sql<number>`sum(${deliveryPackageItems.quantity})`.mapWith(Number),
      })
      .from(deliveryPackageItems)
      .innerJoin(deliveryPackages, eq(deliveryPackageItems.deliveryPackageId, deliveryPackages.id))
      .where(eq(deliveryPackages.outboundDeliveryId, deliveryId))
      .groupBy(deliveryPackageItems.deliveryAllocationId);
    return new Map(rows.map((row) => [row.allocationId, row.quantity]));
  }

  // Removes one material row of a package, once the stock it took is returned or written off
  async deleteMaterial(id: string): Promise<void> {
    await this.db.delete(deliveryPackageMaterials).where(eq(deliveryPackageMaterials.id, id));
  }

  // Takes one packed row out of its package
  async deleteItem(id: string): Promise<void> {
    await this.db.delete(deliveryPackageItems).where(eq(deliveryPackageItems.id, id));
  }

  // Removes every package of the delivery, with what they hold
  async deleteAllByDeliveryId(deliveryId: string): Promise<void> {
    await this.deleteMany(this.beingPacked(deliveryId));
  }

  // Selects a package with its packaging type name, its shipping area's name and how many items it holds
  private selection() {
    return {
      ...getColumns(deliveryPackages),
      packagingTypeName: sql<string | null>`(${this.db
        .select({ name: packagingTypes.name })
        .from(packagingTypes)
        .where(eq(packagingTypes.id, deliveryPackages.packagingTypeId))})`,
      shippingLocationName: sql<string | null>`(${this.db
        .select({ name: locations.name })
        .from(locations)
        .where(eq(locations.id, deliveryPackages.shippingLocationId))})`,
      itemCount: this.db.$count(deliveryPackageItems, eq(deliveryPackageItems.deliveryPackageId, deliveryPackages.id)),
    };
  }

  // The delivery's packages
  private beingPacked(deliveryId: string): SQL {
    return eq(deliveryPackages.outboundDeliveryId, deliveryId);
  }
}
