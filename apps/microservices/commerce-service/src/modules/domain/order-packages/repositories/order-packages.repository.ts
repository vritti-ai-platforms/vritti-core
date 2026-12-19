import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, inArray, isNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  inventoryItems,
  locations,
  type NewOrderPackageInventoryItem,
  type NewOrderPackageItem,
  type OrderPackage,
  type OrderPackageInventoryItem,
  type OrderPackageItem,
  orderPackageInventoryItems,
  orderPackageItems,
  orderPackages,
  packagingTypeItems,
  packagingTypes,
  uom,
} from '@/db/schema';

export type OrderPackageRow = OrderPackage & {
  packagingTypeName: string | null;
  shippingLocationName: string | null;
  itemCount: number;
};

export interface OrderPackageMaterialRow {
  id: string;
  orderPackageId: string;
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
export class OrderPackagesDomainRepository extends PrimaryBaseRepository<typeof orderPackages> {
  constructor(database: PrimaryDatabaseService) {
    super(database, orderPackages);
  }

  // Records material put into a package
  async createMaterials(data: NewOrderPackageInventoryItem[]): Promise<OrderPackageInventoryItem[]> {
    if (data.length === 0) return [];
    return this.db.insert(orderPackageInventoryItems).values(data).returning() as Promise<OrderPackageInventoryItem[]>;
  }

  // Packs so much of an allocation into a package, adding to what the package already holds of it
  async addItem(data: NewOrderPackageItem): Promise<void> {
    await this.db
      .insert(orderPackageItems)
      .values(data)
      .onConflictDoUpdate({
        target: [orderPackageItems.orderPackageId, orderPackageItems.allocationId],
        set: { quantity: sql`${orderPackageItems.quantity} + excluded.quantity` },
      });
  }

  // Changes how much of an item a package's material holds
  async setMaterialQuantity(id: string, quantity: number): Promise<void> {
    await this.db.update(orderPackageInventoryItems).set({ quantity }).where(eq(orderPackageInventoryItems.id, id));
  }

  // Changes how much of an allocation a package holds
  async setItemQuantity(id: string, quantity: number): Promise<void> {
    await this.db.update(orderPackageItems).set({ quantity }).where(eq(orderPackageItems.id, id));
  }

  // Points a packed row at the allocation row its stock now sits in
  async setItemAllocation(id: string, allocationId: string): Promise<void> {
    await this.db.update(orderPackageItems).set({ allocationId }).where(eq(orderPackageItems.id, id));
  }

  // Clears the shipping area of every package of the order
  async clearShippingLocations(orderId: string): Promise<void> {
    await this.updateMany(this.beingPacked(orderId), { shippingLocationId: null });
  }

  // Returns one package of the order with its type name and item count, locked for the caller's transaction
  async findForUpdate(orderId: string, id: string): Promise<OrderPackageRow | undefined> {
    const rows = await this.db
      .select(this.selection())
      .from(orderPackages)
      .where(and(eq(orderPackages.id, id), eq(orderPackages.orderId, orderId), isNull(orderPackages.orderDeliveryId)))
      .for('update', { of: orderPackages });
    return rows[0];
  }

  // Returns the order's packages with their type names and item counts, in sequence
  findAllByOrderId(orderId: string): Promise<OrderPackageRow[]> {
    return this.findAllWithSelect<OrderPackageRow>({
      select: this.selection(),
      where: and(eq(orderPackages.orderId, orderId), isNull(orderPackages.orderDeliveryId)),
      orderBy: [asc(orderPackages.sequence)],
    });
  }

  // Points the packages of the delivery being packed at the delivery they left in
  async tagDelivery(orderId: string, orderDeliveryId: string): Promise<void> {
    await this.updateMany(this.beingPacked(orderId), { orderDeliveryId });
  }

  // Returns the sequence the order's next package takes
  async findNextSequence(orderId: string): Promise<number> {
    const [row] = await this.db
      .select({ next: sql<number>`coalesce(max(${orderPackages.sequence}), 0) + 1`.mapWith(Number) })
      .from(orderPackages)
      .where(eq(orderPackages.orderId, orderId));
    return row?.next ?? 1;
  }

  // Returns the sequence of the first package holding some of an allocation, if any does
  async findSequenceHolding(allocationId: string): Promise<number | undefined> {
    const [row] = await this.db
      .select({ sequence: orderPackages.sequence })
      .from(orderPackageItems)
      .innerJoin(orderPackages, eq(orderPackageItems.orderPackageId, orderPackages.id))
      .where(eq(orderPackageItems.allocationId, allocationId))
      .orderBy(asc(orderPackages.sequence))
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
  async findMaterials(packageIds: string[]): Promise<OrderPackageMaterialRow[]> {
    if (packageIds.length === 0) return [];
    return this.db
      .select({
        id: orderPackageInventoryItems.id,
        orderPackageId: orderPackageInventoryItems.orderPackageId,
        inventoryItemId: orderPackageInventoryItems.inventoryItemId,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        quantity: orderPackageInventoryItems.quantity,
        uomSymbol: uom.symbol,
        allowDecimal: uom.allowDecimal,
        fromType: orderPackageInventoryItems.fromType,
      })
      .from(orderPackageInventoryItems)
      .innerJoin(inventoryItems, eq(orderPackageInventoryItems.inventoryItemId, inventoryItems.id))
      .leftJoin(uom, eq(inventoryItems.uomId, uom.id))
      .where(inArray(orderPackageInventoryItems.orderPackageId, packageIds))
      .orderBy(asc(inventoryItems.name), asc(orderPackageInventoryItems.id));
  }

  // Returns one material row of a package, locked for the caller's transaction
  async findMaterialForUpdate(packageId: string, id: string): Promise<OrderPackageInventoryItem | undefined> {
    const rows = await this.db
      .select()
      .from(orderPackageInventoryItems)
      .where(and(eq(orderPackageInventoryItems.id, id), eq(orderPackageInventoryItems.orderPackageId, packageId)))
      .for('update');
    return rows[0];
  }

  // Returns a package's material row of one item, locked for the caller's transaction
  async findMaterialOfItemForUpdate(
    packageId: string,
    inventoryItemId: string,
  ): Promise<OrderPackageInventoryItem | undefined> {
    const rows = await this.db
      .select()
      .from(orderPackageInventoryItems)
      .where(
        and(
          eq(orderPackageInventoryItems.orderPackageId, packageId),
          eq(orderPackageInventoryItems.inventoryItemId, inventoryItemId),
        ),
      )
      .for('update');
    return rows[0];
  }

  // Returns the ids of a package's material rows
  async findMaterialIds(packageId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: orderPackageInventoryItems.id })
      .from(orderPackageInventoryItems)
      .where(eq(orderPackageInventoryItems.orderPackageId, packageId));
    return rows.map((row) => row.id);
  }

  // Returns the order stock packed into the packages, in the order it was packed
  async findItems(packageIds: string[]): Promise<OrderPackageItem[]> {
    if (packageIds.length === 0) return [];
    return this.db
      .select()
      .from(orderPackageItems)
      .where(inArray(orderPackageItems.orderPackageId, packageIds))
      .orderBy(asc(orderPackageItems.createdAt), asc(orderPackageItems.id));
  }

  // Returns the packed rows of one allocation, latest first, locked for the caller's transaction
  async findItemsOfAllocationForUpdate(allocationId: string): Promise<OrderPackageItem[]> {
    return this.db
      .select()
      .from(orderPackageItems)
      .where(eq(orderPackageItems.allocationId, allocationId))
      .orderBy(desc(orderPackageItems.createdAt), desc(orderPackageItems.id))
      .for('update');
  }

  // Returns one packed row of a package, locked for the caller's transaction
  async findItemForUpdate(packageId: string, id: string): Promise<OrderPackageItem | undefined> {
    const rows = await this.db
      .select()
      .from(orderPackageItems)
      .where(and(eq(orderPackageItems.id, id), eq(orderPackageItems.orderPackageId, packageId)))
      .for('update');
    return rows[0];
  }

  // Returns how much of each of the order's allocations is packed, summed over its packages
  async findPackedQuantities(orderId: string): Promise<Map<string, number>> {
    const rows = await this.db
      .select({
        allocationId: orderPackageItems.allocationId,
        quantity: sql<number>`sum(${orderPackageItems.quantity})`.mapWith(Number),
      })
      .from(orderPackageItems)
      .innerJoin(orderPackages, eq(orderPackageItems.orderPackageId, orderPackages.id))
      .where(and(eq(orderPackages.orderId, orderId), isNull(orderPackages.orderDeliveryId)))
      .groupBy(orderPackageItems.allocationId);
    return new Map(rows.map((row) => [row.allocationId, row.quantity]));
  }

  // Removes one material row of a package, once the stock it took is returned or written off
  async deleteMaterial(id: string): Promise<void> {
    await this.db.delete(orderPackageInventoryItems).where(eq(orderPackageInventoryItems.id, id));
  }

  // Takes one packed row out of its package
  async deleteItem(id: string): Promise<void> {
    await this.db.delete(orderPackageItems).where(eq(orderPackageItems.id, id));
  }

  // Removes every package of the order, with what they hold
  async deleteAllByOrderId(orderId: string): Promise<void> {
    await this.deleteMany(this.beingPacked(orderId));
  }

  // Selects a package with its packaging type name, its shipping area's name and how many items it holds
  private selection() {
    return {
      ...getColumns(orderPackages),
      packagingTypeName: sql<string | null>`(${this.db
        .select({ name: packagingTypes.name })
        .from(packagingTypes)
        .where(eq(packagingTypes.id, orderPackages.packagingTypeId))})`,
      shippingLocationName: sql<string | null>`(${this.db
        .select({ name: locations.name })
        .from(locations)
        .where(eq(locations.id, orderPackages.shippingLocationId))})`,
      itemCount: this.db.$count(orderPackageItems, eq(orderPackageItems.orderPackageId, orderPackages.id)),
    };
  }

  // The order's packages of the delivery being packed: those an earlier delivery of a B2B order took are left alone
  private beingPacked(orderId: string): SQL {
    return and(eq(orderPackages.orderId, orderId), isNull(orderPackages.orderDeliveryId)) as SQL;
  }
}
