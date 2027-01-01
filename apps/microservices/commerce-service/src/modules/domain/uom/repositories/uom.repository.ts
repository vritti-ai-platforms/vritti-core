import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  aliasedTable,
  and,
  eq,
  getColumns,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  type SQL,
  type SQLWrapper,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  commerceSchema,
  inexactConversion,
  inventoryItems,
  inventoryItemUomConversions,
  itemUnitRecords,
  itemUnits,
  offersItemInUnit,
  rowIsReferenced,
  type StandardMeasure,
  type StandardUnit,
  standardUnitRows,
  stockUnitsPerUnit,
  supplierItems,
  type Uom,
  unitQuotable,
  uom,
  uomMeasures,
} from '@/db/schema';
import { type UomKind, UomKindValues } from '../dto/request/uom-select-query.dto';

export type UnitWithUse = { unit: Uom; baseSymbol: string | null; isUsed: boolean };

// A unit the organization has, or a listed one it has not added (`id` null), as the units tables read it
export type UnitTableRow = {
  id: string | null;
  unCode: string | null;
  measureId: string | null;
  name: string;
  symbol: string;
  isStandard: boolean;
  isOn: boolean;
  isMain: boolean;
  baseUnitId: string | null;
  baseSymbol: string | null;
  baseUomQty: number;
  uomQty: number;
  baseOffset: number | null;
  decimals: number;
  isUsed: boolean;
};

// The columns a units table filters, searches and sorts by, as its joined rows name them
export const unitTableColumns = {
  position: sql<number | null>`units.position`.as('position'),
  name: sql<string>`units.name`.as('name'),
  symbol: sql<string>`units.symbol`.as('symbol'),
  unCode: sql<string | null>`units.un_code`.as('un_code'),
  isOn: sql<boolean>`units.is_on`.as('is_on'),
  isStandard: sql<boolean>`units.is_standard`.as('is_standard'),
  isMain: sql<boolean>`units.is_main`.as('is_main'),
  size: sql<string>`units.size`.as('size'),
  decimals: sql<number>`units.decimals`.as('decimals'),
};

export type UnitSelectFilters = { measureId?: string; kind?: UomKind; measure?: StandardMeasure };

@Injectable()
export class UomDomainRepository extends PrimaryBaseRepository<typeof uom> {
  constructor(database: PrimaryDatabaseService) {
    super(database, uom);
  }

  // Returns unit options, narrowed to one measure's and to base or derived units when asked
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

  // Returns the organization's units that are one of the listed ones, or have the name or symbol of one
  findLike(listed: StandardUnit[]): Promise<Uom[]> {
    const names = listed.map((unit) => unit.name.toLowerCase());
    const symbols = listed.map((unit) => unit.symbol.toLowerCase());
    return this.query.findMany({
      where: {
        OR: [
          { isStandard: true, unCode: { in: listed.map((unit) => unit.unCode) } },
          { RAW: (unit) => inArray(sql`lower(${unit.name})`, names) },
          { RAW: (unit) => inArray(sql`lower(${unit.symbol})`, symbols) },
        ],
      },
    });
  }

  // Returns units with the symbol of the unit each is sized in and whether anything uses them: one, a measure's or the
  // packing units
  findWithUse(which: { id: string } | { measureId: string | null }): Promise<UnitWithUse[]> {
    const base = aliasedTable(uom, 'base_uom');
    const where =
      'id' in which
        ? eq(uom.id, which.id)
        : which.measureId === null
          ? isNull(uom.measureId)
          : eq(uom.measureId, which.measureId);
    return this.db
      .select({
        unit: getColumns(uom),
        baseSymbol: base.symbol,
        isUsed: sql<boolean>`${rowIsReferenced(uom, uom.id)}`,
      })
      .from(uom)
      .leftJoin(base, eq(base.id, uom.baseUnitId))
      .where(where)
      .orderBy(uom.name);
  }

  // Returns a page of a units table and how many units match in all: the listed units joined with the organization's own of
  // the same measure, or the packing units (`measureId` null), as the screen also offers what is not added yet
  async findForTable(
    source: { listed: StandardUnit[]; measureId: string | null | undefined },
    page: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: UnitTableRow[]; count: number }> {
    const units = this.unitTableSource(source.listed, source.measureId);
    const { position: _position, size: _size, ...columns } = units._.selectedFields;
    const [result, count] = await Promise.all([
      this.db
        .select({
          ...columns,
          isUsed: sql<boolean>`case when ${units.id} is null then false else ${rowIsReferenced(uom, units.id)} end`,
        })
        .from(units)
        .where(page.where)
        .orderBy(...page.orderBy)
        .limit(page.limit)
        .offset(page.offset),
      this.db.$count(units, page.where),
    ]);
    return { result, count };
  }

  // Returns whether any row anywhere points at the unit, past row-level security
  async isReferenced(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ referenced: sql<boolean>`${rowIsReferenced(uom, id)}` })
      .from(uom)
      .where(eq(uom.id, id));
    return row.referenced;
  }

  // Returns where quantities are recorded in the unit with more decimals than given, past row-level security
  // (db/objects/12-unit-decimals.sql)
  async findPlacesOverDecimals(id: string, decimals: number): Promise<string[]> {
    const rows = await this.db
      .select({
        place: sql<string>`${sql.identifier(commerceSchema.schemaName)}.unit_quantities_over_decimals(${uom.id}, ${decimals})`,
      })
      .from(uom)
      .where(eq(uom.id, id));
    return rows.map((row) => row.place);
  }

  // Returns the items stocked in the unit that convert to it, or are recorded in a unit worth it, only with more decimals
  // than given
  async findItemsNeedingDecimals(id: string, decimals: number): Promise<string[]> {
    const records = itemUnitRecords().as('records');
    const recordUnit = aliasedTable(uom, 'record_unit');
    const size = stockUnitsPerUnit({ id: inventoryItems.id, uomId: inventoryItems.uomId }, recordUnit);
    const [converting, recorded] = await Promise.all([
      this.db
        .selectDistinct({ name: inventoryItems.name })
        .from(inventoryItemUomConversions)
        .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemUomConversions.inventoryItemId))
        .where(and(eq(inventoryItems.uomId, id), inexactConversion(decimals))),
      this.db
        .selectDistinct({ name: inventoryItems.name })
        .from(records)
        .innerJoin(inventoryItems, eq(inventoryItems.id, records.inventoryItemId))
        .innerJoin(recordUnit, eq(recordUnit.id, records.uomId))
        .where(and(eq(inventoryItems.uomId, id), ne(records.uomId, id), sql`scale(trim_scale(${size})) > ${decimals}`)),
    ]);
    return [...new Set([...converting, ...recorded].map((row) => row.name))].sort();
  }

  // Joins the listed units with the organization's units of the same measure, or its packing units, into the rows a units
  // table searches, filters and sorts
  private unitTableSource(listed: StandardUnit[], measureId: string | null | undefined) {
    const base = aliasedTable(uom, 'base_uom');
    const standard = standardUnitRows(listed);
    const owned = this.db
      .select({
        ...getColumns(uom),
        standardCode: sql<string | null>`case when ${uom.isStandard} then ${uom.unCode} end`.as('standard_code'),
        baseSymbol: sql<string | null>`${base.symbol}`.as('base_symbol'),
      })
      .from(uom)
      .leftJoin(base, eq(base.id, uom.baseUnitId))
      .where(
        measureId === undefined
          ? sql`false`
          : measureId === null
            ? isNull(uom.measureId)
            : eq(uom.measureId, measureId),
      )
      .as('owned_units');
    const isOn = sql<boolean>`${owned.id} is not null`;
    // A unit the organization has reads from its own row, any other from the list
    const pick = <T>(own: SQLWrapper, fromList: SQLWrapper) =>
      sql<T>`case when ${isOn} then ${own} else ${fromList} end`;
    return this.db
      .select({
        id: sql<string | null>`${owned.id}`.as('unit_id'),
        position: sql<number | null>`${standard.position}`.as('position'),
        unCode: pick<string | null>(owned.unCode, standard.unCode).as('un_code'),
        measureId: sql<string | null>`${owned.measureId}`.as('measure_id'),
        name: pick<string>(owned.name, standard.name).as('name'),
        symbol: pick<string>(owned.symbol, standard.symbol).as('symbol'),
        isStandard: pick<boolean>(owned.isStandard, sql`true`).as('is_standard'),
        isOn: isOn.as('is_on'),
        isMain: pick<boolean>(sql`${owned.baseUnitId} is null`, standard.isMain).as('is_main'),
        baseUnitId: sql<string | null>`${owned.baseUnitId}`.as('base_unit_id'),
        baseSymbol: pick<string | null>(owned.baseSymbol, standard.baseSymbol).as('base_symbol'),
        baseUomQty: pick<number>(owned.baseUomQty, standard.baseUomQty).mapWith(Number).as('base_uom_qty'),
        uomQty: pick<number>(owned.uomQty, standard.uomQty).mapWith(Number).as('uom_qty'),
        baseOffset: pick<number | null>(owned.baseOffset, standard.baseOffset).mapWith(Number).as('base_offset'),
        decimals: pick<number>(owned.decimals, standard.decimals).as('decimals'),
        size: pick<string>(
          sql`${owned.baseUomQty}::numeric / ${owned.uomQty}`,
          sql`${standard.baseUomQty}::numeric / ${standard.uomQty}`,
        ).as('size'),
      })
      .from(standard)
      .fullJoin(owned, eq(owned.standardCode, standard.unCode))
      .as('units');
  }

  // What every unit picker lists by: the unit's id and its name or symbol, described by its name when asked, grouped by
  // measure when asked
  private unitSelect(page: SelectPageOptions) {
    return {
      ...page,
      value: { default: 'id', allowed: { id: uom.id } },
      label: { default: 'name', allowed: { name: uom.name, symbol: uom.symbol } },
      description: { default: null, allowed: { name: uom.name } },
      groupId: {
        default: null,
        allowed: {
          measureId: {
            value: uom.measureId,
            groups: { table: uomMeasures, id: uomMeasures.id, label: uomMeasures.name },
          },
        },
      },
    };
  }

  // The fields every unit picker may return
  private unitFields() {
    return { symbol: uom.symbol, decimals: uom.decimals };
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

  // Builds the conditions for one measure's units, one kind of unit, and a standard measure's units; without a measure
  // the units are for counting an item in, which a unit with an offset (°F) cannot
  private unitConditions(filters: UnitSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (!filters.measureId && !filters.measure) conditions.push(isNull(uom.baseOffset));
    if (filters.measureId) conditions.push(eq(uom.measureId, filters.measureId));
    if (filters.measure) {
      conditions.push(
        inArray(
          uom.measureId,
          this.db.select({ id: uomMeasures.id }).from(uomMeasures).where(eq(uomMeasures.standardCode, filters.measure)),
        ),
      );
    }
    if (filters.kind === UomKindValues.BASE) conditions.push(isNull(uom.baseUnitId));
    if (filters.kind === UomKindValues.DERIVED) conditions.push(isNotNull(uom.baseUnitId));
    if (filters.kind === UomKindValues.PACKING) conditions.push(isNull(uom.baseUnitId), isNull(uom.measureId));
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
