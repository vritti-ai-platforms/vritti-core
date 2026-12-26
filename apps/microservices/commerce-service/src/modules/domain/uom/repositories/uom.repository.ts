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
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  inexactConversion,
  inventoryItems,
  inventoryItemUomConversions,
  itemUnitRecords,
  itemUnits,
  offersItemInUnit,
  rowIsReferenced,
  stockUnitsPerUnit,
  supplierItems,
  type Uom,
  type UomMeasure,
  unitQuotable,
  uom,
  uomDimensions,
} from '@/db/schema';
import { type UomKind, UomKindValues } from '../dto/request/uom-select-query.dto';

export type UomWithBase = Uom & { baseUnitSymbol: string | null };

export type UnitConversionRow = {
  inventoryItemName: string;
  uomId: string;
  primaryUomId: string;
  primaryUomQty: number;
  uomQty: number;
};

export type WholePrimaryUnitRow = { id: string; itemCount: number };

export type ItemConversionRow = {
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  primaryUomQty: number;
  uomQty: number;
};

export type UnitSelectFilters = { dimensionId?: string; kind?: UomKind; measure?: UomMeasure };

@Injectable()
export class UomDomainRepository extends PrimaryBaseRepository<typeof uom> {
  constructor(database: PrimaryDatabaseService) {
    super(database, uom);
  }

  // Returns the UOM matching a symbol within the current org (RLS enforces scope)
  async findBySymbol(symbol: string): Promise<Uom | undefined> {
    return this.model.findFirst({ where: { symbol } });
  }

  // Returns unit options, narrowed to one dimension's and to base or derived units when asked
  findForUnitSelectOptions(page: SelectPageOptions, filters: UnitSelectFilters) {
    return this.findForPlainUnits(page, this.unitConditions(filters));
  }

  // Returns an item's unit options by their size in its primary unit; each one's size is filled in by the API layer
  findForItemUnitSelectOptions(page: SelectPageOptions, inventoryItemId: string) {
    return this.findForSelect({
      ...this.unitSelect(page),
      additionals: {
        allowed: {
          ...this.unitFields(),
          primaryUomQty: computedAdditional<number>(),
          uomQty: computedAdditional<number>(),
        },
      },
      orderBy: {
        default: 'size',
        allowed: {
          size: stockUnitsPerUnit({ id: inventoryItemId, uomId: this.primaryUnitOf(inventoryItemId) }, uom),
          name: uom.name,
        },
      },
      conditions: [this.allowedForItemCondition(inventoryItemId)],
    });
  }

  // Returns the unit options a supplier sells an item in to the request's site: from one of our sites in its legal entity
  // every unit the item can use, from any other supplier its supplier items' units
  findForSupplierUnitSelectOptions(page: SelectPageOptions, inventoryItemId: string, supplierId: string) {
    return this.findForPlainUnits(page, [
      this.allowedForItemCondition(inventoryItemId),
      offersItemInUnit(supplierId, inventoryItemId, uom.id),
    ]);
  }

  // Returns an item's unit options the supplier has no supplier item in yet, keeping the unit of the supplier item being
  // edited
  findForNewSupplierUnitSelectOptions(
    page: SelectPageOptions,
    inventoryItemId: string,
    supplierId: string,
    supplierItemId?: string,
  ) {
    return this.findForPlainUnits(page, [
      this.allowedForItemCondition(inventoryItemId),
      notInArray(uom.id, this.supplierItemUnits(inventoryItemId, supplierId, supplierItemId)),
    ]);
  }

  // Returns an item's unit options the quotation can take another line for
  findForQuotationUnitSelectOptions(page: SelectPageOptions, quotationId: string, inventoryItemId: string) {
    return this.findForPlainUnits(page, [
      this.allowedForItemCondition(inventoryItemId),
      unitQuotable(quotationId, inventoryItemId, uom.id),
    ]);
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

  // Returns a dimension's base units
  findBaseUnitsOfDimension(dimensionId: string): Promise<Uom[]> {
    return this.db
      .select()
      .from(uom)
      .where(and(eq(uom.dimensionId, dimensionId), isNull(uom.baseUnitId)))
      .orderBy(uom.name);
  }

  // Returns the item conversions among the units: items counted in one of them converting to another
  findConversionsAmong(unitIds: string[]): Promise<UnitConversionRow[]> {
    return this.db
      .select({
        inventoryItemName: inventoryItems.name,
        uomId: inventoryItemUomConversions.uomId,
        primaryUomId: inventoryItems.uomId,
        primaryUomQty: inventoryItemUomConversions.primaryUomQty,
        uomQty: inventoryItemUomConversions.uomQty,
      })
      .from(inventoryItemUomConversions)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemUomConversions.inventoryItemId))
      .where(and(inArray(inventoryItems.uomId, unitIds), inArray(inventoryItemUomConversions.uomId, unitIds)))
      .orderBy(inventoryItems.name);
  }

  // Returns the items' own conversions on the units, by item
  findItemConversionsOn(unitIds: string[]): Promise<ItemConversionRow[]> {
    return this.db
      .select({
        inventoryItemId: inventoryItemUomConversions.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        uomId: inventoryItemUomConversions.uomId,
        primaryUomQty: inventoryItemUomConversions.primaryUomQty,
        uomQty: inventoryItemUomConversions.uomQty,
      })
      .from(inventoryItemUomConversions)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemUomConversions.inventoryItemId))
      .where(inArray(inventoryItemUomConversions.uomId, unitIds))
      .orderBy(inventoryItems.name);
  }

  // Returns the units among the given ones that take no decimals and count at least one item, with how many
  async findWholePrimaryUnits(unitIds: string[]): Promise<WholePrimaryUnitRow[]> {
    const rows = await this.db
      .select({ id: uom.id, itemCount: sql<number>`count(${inventoryItems.id})` })
      .from(uom)
      .innerJoin(inventoryItems, eq(inventoryItems.uomId, uom.id))
      .where(and(inArray(uom.id, unitIds), eq(uom.allowDecimal, false)))
      .groupBy(uom.id);
    return rows.map((row) => ({ id: row.id, itemCount: Number(row.itemCount) }));
  }

  // Returns whether any row anywhere points at the unit, past row-level security
  async isReferenced(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ referenced: sql<boolean>`${rowIsReferenced(uom, id)}` })
      .from(uom)
      .where(eq(uom.id, id));
    return row?.referenced ?? false;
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

  // Returns the items stocked in the unit with records in another unit worth a fraction of it
  async findItemsWithFractionalRecords(id: string): Promise<string[]> {
    const records = itemUnitRecords().as('records');
    const recordUnit = aliasedTable(uom, 'record_unit');
    const size = stockUnitsPerUnit({ id: inventoryItems.id, uomId: inventoryItems.uomId }, recordUnit);
    const rows = await this.db
      .selectDistinct({ name: inventoryItems.name })
      .from(records)
      .innerJoin(inventoryItems, eq(inventoryItems.id, records.inventoryItemId))
      .innerJoin(recordUnit, eq(recordUnit.id, records.uomId))
      .where(and(eq(inventoryItems.uomId, id), ne(records.uomId, id), sql`mod(${size}, 1) <> 0`))
      .orderBy(inventoryItems.name);
    return rows.map((row) => row.name);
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

  // What every unit picker lists by: the unit's id and its name or symbol, described by its name when asked, grouped by
  // dimension when asked
  private unitSelect(page: SelectPageOptions) {
    return {
      ...page,
      value: { default: 'id', allowed: { id: uom.id } },
      label: { default: 'name', allowed: { name: uom.name, symbol: uom.symbol } },
      description: { default: null, allowed: { name: uom.name } },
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

  // Lists unit options with the fields and sorts every plain unit picker shares, under the conditions
  private findForPlainUnits(page: SelectPageOptions, conditions: SQL[]) {
    return this.findForSelect({
      ...this.unitSelect(page),
      additionals: { allowed: this.unitFields() },
      orderBy: { default: 'name', allowed: { name: uom.name, symbol: uom.symbol } },
      conditions,
    });
  }

  // Builds the conditions for one dimension's units, one kind of unit, and the units of weights or of volumes
  private unitConditions(filters: UnitSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.dimensionId) conditions.push(eq(uom.dimensionId, filters.dimensionId));
    if (filters.measure) {
      conditions.push(
        inArray(
          uom.dimensionId,
          this.db
            .select({ id: uomDimensions.id })
            .from(uomDimensions)
            .where(eq(uomDimensions.measure, filters.measure)),
        ),
      );
    }
    if (filters.kind === UomKindValues.BASE) conditions.push(isNull(uom.baseUnitId));
    if (filters.kind === UomKindValues.DERIVED) conditions.push(isNotNull(uom.baseUnitId));
    return conditions;
  }

  // Selects the units a supplier has supplier items for an item in, but for the one supplier item given
  private supplierItemUnits(inventoryItemId: string, supplierId: string, exceptSupplierItemId?: string) {
    return this.db
      .select({ uomId: supplierItems.uomId })
      .from(supplierItems)
      .where(
        and(
          eq(supplierItems.supplierId, supplierId),
          eq(supplierItems.inventoryItemId, inventoryItemId),
          exceptSupplierItemId ? ne(supplierItems.id, exceptSupplierItemId) : undefined,
        ),
      );
  }

  // Builds the condition keeping the units an item can use
  private allowedForItemCondition(inventoryItemId: string): SQL {
    const units = itemUnits().as('item_units');
    return inArray(
      uom.id,
      this.db
        .select({ uomId: units.uomId })
        .from(inventoryItems)
        .crossJoinLateral(units)
        .where(eq(inventoryItems.id, inventoryItemId)),
    );
  }

  // Selects the primary unit of an item
  private primaryUnitOf(inventoryItemId: string): SQL {
    return sql`(${this.db.select({ uomId: inventoryItems.uomId }).from(inventoryItems).where(eq(inventoryItems.id, inventoryItemId))})`;
  }
}
