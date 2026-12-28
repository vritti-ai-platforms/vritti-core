import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, eq, exists, getColumns, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemType,
  type InventoryTracking,
  inventoryItems,
  packagingTypeItems,
  packagingTypes,
  uom,
} from '@/db/schema';
import type { PackagingTypeItemRow, PackagingTypeMaterial } from '../dto/entity/packaging-type.dto';

export interface PackagingItemCandidate {
  packagingTypeName: string;
  name: string | null;
  type: InventoryItemType | null;
  tracking: InventoryTracking | null;
  alreadyAdded: boolean;
}

@Injectable()
export class PackagingTypeItemsDomainRepository extends PrimaryBaseRepository<typeof packagingTypeItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, packagingTypeItems);
  }

  // Returns the items a packaging type uses, with item name, SKU and stock unit symbol, by item name
  findAllByPackagingTypeId(packagingTypeId: string): Promise<PackagingTypeItemRow[]> {
    return this.findAllWithSelect<PackagingTypeItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: eq(packagingTypeItems.packagingTypeId, packagingTypeId),
      orderBy: [asc(inventoryItems.name), asc(packagingTypeItems.id)],
    });
  }

  // Returns one packaging type item with item name, SKU and stock unit symbol
  findDetail(id: string): Promise<PackagingTypeItemRow | undefined> {
    return this.findById<PackagingTypeItemRow>(id, { select: this.selection(), joins: this.joins() });
  }

  // Returns each given packaging type's items as materials (item name, quantity, stock unit symbol) by item name, in one
  // query; a type with no items is absent from the map
  async findMaterialsByPackagingTypeIds(packagingTypeIds: string[]): Promise<Map<string, PackagingTypeMaterial[]>> {
    if (packagingTypeIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        packagingTypeId: packagingTypeItems.packagingTypeId,
        materials: sql<PackagingTypeMaterial[]>`json_agg(json_build_object(
          'name', ${inventoryItems.name},
          'quantity', ${packagingTypeItems.quantity},
          'uomSymbol', ${uom.symbol}
        ) ORDER BY ${inventoryItems.name}, ${packagingTypeItems.id})`,
      })
      .from(packagingTypeItems)
      .innerJoin(inventoryItems, eq(packagingTypeItems.inventoryItemId, inventoryItems.id))
      .leftJoin(uom, eq(inventoryItems.uomId, uom.id))
      .where(inArray(packagingTypeItems.packagingTypeId, packagingTypeIds))
      .groupBy(packagingTypeItems.packagingTypeId);
    return new Map(rows.map((row) => [row.packagingTypeId, row.materials]));
  }

  // Returns the packaging type with the item about to be added, its type and tracking and whether the type has it
  async findCandidate(packagingTypeId: string, inventoryItemId: string): Promise<PackagingItemCandidate | undefined> {
    const added = this.db
      .select({ one: sql`1` })
      .from(packagingTypeItems)
      .where(
        and(
          eq(packagingTypeItems.packagingTypeId, packagingTypes.id),
          eq(packagingTypeItems.inventoryItemId, inventoryItemId),
        ),
      );
    const [row] = await this.db
      .select({
        packagingTypeName: packagingTypes.name,
        name: inventoryItems.name,
        type: inventoryItems.type,
        tracking: inventoryItems.tracking,
        alreadyAdded: sql<boolean>`${exists(added)}`,
      })
      .from(packagingTypes)
      .leftJoin(inventoryItems, eq(inventoryItems.id, inventoryItemId))
      .where(eq(packagingTypes.id, packagingTypeId))
      .limit(1);
    return row;
  }

  // Selects a packaging type item with its inventory item name, SKU and stock unit
  private selection() {
    return {
      ...getColumns(packagingTypeItems),
      inventoryItemName: inventoryItems.name,
      inventoryItemSku: inventoryItems.sku,
      uomSymbol: uom.symbol,
      uomDecimals: uom.decimals,
    };
  }

  // Joins the inventory item and the stock unit its quantity is counted in
  private joins(): RepositoryJoin[] {
    return [
      { table: inventoryItems, on: eq(packagingTypeItems.inventoryItemId, inventoryItems.id), type: 'inner' },
      { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'inner' },
    ];
  }
}
