import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  aliasedTable,
  and,
  eq,
  getColumns,
  ilike,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import type { SelectPageOptions } from '@vritti/api-sdk/select';
import {
  inexactConversion,
  inventoryItems,
  inventoryItemUomConversions,
  supplierItems,
  type Uom,
  uom,
  uomDimensions,
} from '@/db/schema';

export type UomWithBase = Uom & { baseUnitSymbol: string | null };

export type UomSelectFilters = {
  derivedOnly?: boolean;
  baseOnly?: boolean;
  dimensionId?: string;
  inventoryItemId?: string;
  newForSupplierId?: string;
  soldBySupplierId?: string;
};

@Injectable()
export class UomDomainRepository extends PrimaryBaseRepository<typeof uom> {
  constructor(database: PrimaryDatabaseService) {
    super(database, uom);
  }

  // Returns the UOM matching a symbol within the current org (RLS enforces scope)
  async findBySymbol(symbol: string): Promise<Uom | undefined> {
    return this.model.findFirst({ where: { symbol } });
  }

  // Unit options by the picker's filters: base or derived units, a dimension's, or an item's — those a supplier sells it
  // in, or those a supplier has no item for yet
  findForSelectOptions(page: SelectPageOptions, filters: UomSelectFilters) {
    return this.findForSelect({
      ...this.unitSelect(page),
      additionals: { allowed: this.unitFields() },
      orderBy: { default: 'name', allowed: { name: uom.name, symbol: uom.symbol } },
      conditions: this.unitConditions(filters),
    });
  }

  // An item's unit options, each with its size against the item's primary unit — 1:1 for the primary unit itself,
  // which has no conversion row
  findForItemUnitSelectOptions(page: SelectPageOptions, inventoryItemId: string) {
    return this.findForSelect({
      ...this.unitSelect(page),
      additionals: {
        allowed: {
          ...this.unitFields(),
          primaryUomQty: sql<number>`COALESCE(${inventoryItemUomConversions.primaryUomQty}, 1)`,
          uomQty: sql<number>`COALESCE(${inventoryItemUomConversions.uomQty}, 1)`,
        },
      },
      orderBy: {
        default: 'size',
        allowed: {
          size: sql`COALESCE(${inventoryItemUomConversions.primaryUomQty}::numeric / ${inventoryItemUomConversions.uomQty}, 1)`,
          name: uom.name,
        },
      },
      joins: [
        {
          table: inventoryItemUomConversions,
          on: and(
            eq(inventoryItemUomConversions.uomId, uom.id),
            eq(inventoryItemUomConversions.inventoryItemId, inventoryItemId),
          ),
          type: 'left' as const,
        },
      ],
      conditions: [this.allowedForItemCondition(inventoryItemId)],
    });
  }

  // The units a supplier sells an item in — its supplier items' units — as a condition on the unit
  soldBySupplierCondition(supplierId: string, inventoryItemId: string): SQL {
    return inArray(
      uom.id,
      this.db
        .select({ uomId: supplierItems.uomId })
        .from(supplierItems)
        .where(and(eq(supplierItems.supplierId, supplierId), eq(supplierItems.inventoryItemId, inventoryItemId))),
    );
  }

  // Returns a subquery resolving to the UOM IDs an inventory item is allowed to transact in: (a) per-item conversion
  // overrides in inventory_item_uom_conversions (b) every UOM in the global "family" (sharing COALESCE(base_unit_id,
  // id) with the item's primary) Used as an inArray filter inside findForSelect.
  allowedUomIdsForItemSubquery(itemId: string): SQL {
    return sql`(
      WITH p AS (
        SELECT COALESCE(base_unit_id, id) AS family_root
        FROM ${uom}
        WHERE id = (SELECT uom_id FROM ${inventoryItems} WHERE id = ${itemId})
      )
      SELECT DISTINCT id FROM (
        SELECT uom_id AS id
        FROM ${inventoryItemUomConversions}
        WHERE inventory_item_id = ${itemId}
        UNION
        SELECT u.id
        FROM ${uom} u, p
        WHERE COALESCE(u.base_unit_id, u.id) = p.family_root
      ) sub
    )`;
  }

  // Returns paginated UOMs joined with their base unit symbol (self-join via aliased uom table)
  async findForTableWithBase(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: UomWithBase[]; count: number }> {
    const baseUom = aliasedTable(uom, 'base_uom');
    const { result, count } = await this.findAllAndCount<UomWithBase>({
      select: { ...getColumns(uom), baseUnitSymbol: baseUom.symbol },
      joins: [{ table: baseUom, on: eq(uom.baseUnitId, baseUom.id) }],
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
    return { result, count };
  }

  // Returns up to limit+1 UOMs joined with their base unit symbol (self-join) for keyset pagination.
  async findKeysetWithBase(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
  }): Promise<{ rows: UomWithBase[]; hasMore: boolean }> {
    const baseUom = aliasedTable(uom, 'base_uom');
    return this.findKeyset<UomWithBase>({
      select: { ...getColumns(uom), baseUnitSymbol: baseUom.symbol },
      joins: [{ table: baseUom, on: eq(uom.baseUnitId, baseUom.id) }],
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
    });
  }

  // Returns base units, optionally filtered by name or symbol
  async findBaseUnits(search?: string): Promise<Uom[]> {
    const baseCondition = isNull(uom.baseUnitId);
    const where = search
      ? and(baseCondition, or(ilike(uom.name, `%${search}%`), ilike(uom.symbol, `%${search}%`)))
      : baseCondition;
    return this.db.select().from(uom).where(where).orderBy(uom.name);
  }

  // Returns all derived units for a given base unit
  async findDerivedUnits(baseUnitId: string): Promise<Uom[]> {
    return this.db.select().from(uom).where(eq(uom.baseUnitId, baseUnitId)).orderBy(uom.name);
  }

  // Counts the items counted in the unit whose conversions would no longer come to it exactly were it to take no
  // decimals: units that hold a fraction of it
  async countItemsWithFractionalConversions(id: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(distinct ${inventoryItems.id})` })
      .from(inventoryItemUomConversions)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemUomConversions.inventoryItemId))
      .where(and(eq(inventoryItems.uomId, id), inexactConversion(false)));
    return Number(row?.count ?? 0);
  }

  // Returns a set of UOM IDs that have at least one reference (cannot be deleted)
  async findReferencedIds(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const [invItems, suppItems, derived, uomOverrides] = await Promise.all([
      this.db.select({ id: inventoryItems.uomId }).from(inventoryItems).where(inArray(inventoryItems.uomId, ids)),
      this.db.select({ id: supplierItems.uomId }).from(supplierItems).where(inArray(supplierItems.uomId, ids)),
      this.db.select({ id: uom.baseUnitId }).from(uom).where(inArray(uom.baseUnitId, ids)),
      this.db
        .select({ id: inventoryItemUomConversions.uomId })
        .from(inventoryItemUomConversions)
        .where(inArray(inventoryItemUomConversions.uomId, ids)),
    ]);
    const referenced = new Set<string>();
    for (const row of [...invItems, ...suppItems, ...derived, ...uomOverrides]) {
      if (row.id) referenced.add(row.id);
    }
    return referenced;
  }

  // Counts references to this UOM across inventory items, supplier items, derived units, and per-item overrides
  async countReferences(
    id: string,
  ): Promise<{ inventoryItems: number; supplierItems: number; derivedUnits: number; uomOverrides: number }> {
    const [invResult, suppResult, derivedResult, overridesResult] = await Promise.all([
      this.db.select({ count: sql<number>`count(*)` }).from(inventoryItems).where(eq(inventoryItems.uomId, id)),
      this.db.select({ count: sql<number>`count(*)` }).from(supplierItems).where(eq(supplierItems.uomId, id)),
      this.db.select({ count: sql<number>`count(*)` }).from(uom).where(eq(uom.baseUnitId, id)),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(inventoryItemUomConversions)
        .where(eq(inventoryItemUomConversions.uomId, id)),
    ]);
    return {
      inventoryItems: Number(invResult[0]?.count ?? 0),
      supplierItems: Number(suppResult[0]?.count ?? 0),
      derivedUnits: Number(derivedResult[0]?.count ?? 0),
      uomOverrides: Number(overridesResult[0]?.count ?? 0),
    };
  }

  // What every unit picker lists by: the unit's id and name, grouped by dimension when asked
  private unitSelect(page: SelectPageOptions) {
    return {
      ...page,
      value: { default: 'id', allowed: { id: uom.id } },
      label: { default: 'name', allowed: { name: uom.name } },
      groupId: {
        default: null,
        allowed: {
          dimensionId: {
            value: uom.dimensionId,
            groups: { table: uomDimensions, id: uomDimensions.id, label: uomDimensions.name },
          },
        },
      },
    };
  }

  // The fields every unit picker may return
  private unitFields() {
    return { symbol: uom.symbol, allowDecimal: uom.allowDecimal };
  }

  // derivedOnly and baseOnly keep one kind of unit, dimensionId one dimension's, and inventoryItemId the item's units,
  // narrowed with soldBySupplierId to those the supplier sells it in and with newForSupplierId to those it has no item in
  private unitConditions(filters: UomSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.derivedOnly) conditions.push(isNotNull(uom.baseUnitId));
    if (filters.baseOnly) conditions.push(isNull(uom.baseUnitId));
    if (filters.dimensionId) conditions.push(eq(uom.dimensionId, filters.dimensionId));
    if (!filters.inventoryItemId) return conditions;
    conditions.push(this.allowedForItemCondition(filters.inventoryItemId));
    if (filters.soldBySupplierId) {
      conditions.push(this.soldBySupplierCondition(filters.soldBySupplierId, filters.inventoryItemId));
    }
    if (filters.newForSupplierId) {
      conditions.push(
        notInArray(
          uom.id,
          this.db
            .select({ uomId: supplierItems.uomId })
            .from(supplierItems)
            .where(
              and(
                eq(supplierItems.supplierId, filters.newForSupplierId),
                eq(supplierItems.inventoryItemId, filters.inventoryItemId),
              ),
            ),
        ),
      );
    }
    return conditions;
  }

  // The units an item transacts in, as a condition on the unit
  private allowedForItemCondition(inventoryItemId: string): SQL {
    return sql`${uom.id} IN ${this.allowedUomIdsForItemSubquery(inventoryItemId)}`;
  }
}
