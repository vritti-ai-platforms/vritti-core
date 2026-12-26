import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  countDistinct,
  eq,
  exists,
  getColumns,
  inArray,
  notExists,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { type SelectPageOptions, type SelectQueryResult } from '@vritti/api-sdk/select';
import {
  CheckoutStatusValues,
  catalogListings,
  categories,
  checkoutLines,
  checkouts,
  type FulfilmentType,
  FulfilmentTypeValues,
  type HeldValueRow,
  heldValueLabelSql,
  heldValueSelection,
  inventoryItemMrps,
  inventoryItems,
  type NewOfferingVariant,
  type NewOfferingVariantPropertyValue,
  type OfferingVariant,
  offeringBom,
  offeringProperties,
  offeringPropertyValues,
  offerings,
  offeringVariantPropertyValues,
  offeringVariants,
  properties,
  propertyValues,
  stockUnitsPerUnit,
  taxClasses,
  uom,
  variantPropertiesSql,
} from '@/db/schema';

export interface OfferingRef {
  id: string;
  code: string;
  name: string;
  fulfilmentType: FulfilmentType;
  taxClassId: string;
}

// One value a variant holds, as its row and detail page name it
export interface VariantValueRef {
  propertyId: string;
  propertyName: string;
  valueId: string | null;
  value: string;
  valueCode: string | null;
}

export interface VariantOptionRow {
  id: string;
  code: string;
}

export type VariantWithBomCount = OfferingVariant & { bomLineCount: number };

export interface VariantItemMrpRow {
  amount: bigint;
  currencyCode: string;
  quantity: string;
  stockUnitsPerBomUnit: string | null;
  stockUnitsPerMrpUnit: string | null;
}

export interface VariantDeleteCheck {
  id: string;
  code: string;
  openCheckouts: number;
}

export type OfferingVariantCounts = {
  bomLineCount: number;
};

export interface ExportVariantRow {
  code: string;
  externalSku: string | null;
  values: VariantValueRef[];
  salesUomName: string;
  taxClassName: string;
  isTaxClassOverridden: boolean;
  fulfilmentType: FulfilmentType;
  isFulfilmentOverridden: boolean;
  bomLineCount: number;
  isActive: boolean;
  isOfferingActive: boolean;
}

export type OfferingVariantTableRow = OfferingVariant & {
  salesUomName: string;
  taxClassName: string;
  values: VariantValueRef[];
  propertyValues: VariantValueRef[];
  bomLineCount: number;
  canMarkActive: boolean;
  canDelete: boolean;
};

// One value an offering's variant option comes in: `id` is the offering's own row for it
export interface VariantOptionValueRow extends HeldValueRow {
  id: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  optionSortOrder: number;
  value: string;
  code: string | null;
  uomSymbol: string | null;
}

export interface VariantProperty {
  id: string;
  name: string;
}

@Injectable()
export class OfferingVariantsDomainRepository extends PrimaryBaseRepository<typeof offeringVariants> {
  constructor(database: PrimaryDatabaseService) {
    super(database, offeringVariants);
  }

  // An MRP of the item a variant is made of, with what turns it into the MRP of one sales unit: how much of the item
  // the variant holds and the stock units its unit and the MRP's unit come to. None when the MRP is of another item
  async findItemMrp(variantId: string, inventoryItemMrpId: string): Promise<VariantItemMrpRow | undefined> {
    const bomUnit = alias(uom, 'bom_unit');
    const mrpUnit = alias(uom, 'mrp_unit');
    const item = { id: inventoryItems.id, uomId: inventoryItems.uomId };
    const [row] = await this.db
      .select({
        amount: inventoryItemMrps.amount,
        currencyCode: inventoryItemMrps.currencyCode,
        quantity: sql<string>`${offeringBom.quantity}::text`,
        stockUnitsPerBomUnit: stockUnitsPerUnit(item, bomUnit),
        stockUnitsPerMrpUnit: stockUnitsPerUnit(item, mrpUnit),
      })
      .from(inventoryItemMrps)
      .innerJoin(offeringBom, eq(offeringBom.inventoryItemId, inventoryItemMrps.inventoryItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemMrps.inventoryItemId))
      .innerJoin(bomUnit, eq(bomUnit.id, offeringBom.uomId))
      .innerJoin(mrpUnit, eq(mrpUnit.id, inventoryItemMrps.uomId))
      .where(and(eq(inventoryItemMrps.id, inventoryItemMrpId), eq(offeringBom.variantId, variantId)))
      .limit(1);
    return row;
  }

  // The parent offering, read here rather than through the offerings module
  async findOffering(offeringId: string): Promise<OfferingRef | undefined> {
    const [row] = await this.db
      .select({
        id: offerings.id,
        code: offerings.code,
        name: offerings.name,
        fulfilmentType: offerings.fulfilmentType,
        taxClassId: offerings.taxClassId,
      })
      .from(offerings)
      .where(eq(offerings.id, offeringId))
      .limit(1);
    return row;
  }

  // The values the variant is made from, in the offering's variant option order
  private valuesJson() {
    const valueUom = alias(uom, 'value_uom');
    return this.db
      .select({
        json: sql`coalesce(json_agg(json_build_object(
          'propertyId', ${properties.id},
          'propertyName', ${properties.name},
          'valueId', ${propertyValues.id},
          'value', ${this.heldLabel(valueUom)},
          'valueCode', ${propertyValues.code}
        ) order by ${offeringProperties.sortOrder}), '[]'::json)`,
      })
      .from(offeringVariantPropertyValues)
      .innerJoin(
        offeringProperties,
        and(
          eq(offeringProperties.offeringId, offeringVariants.offeringId),
          eq(offeringProperties.propertyId, offeringVariantPropertyValues.propertyId),
          eq(offeringProperties.isVariant, true),
        ),
      )
      .innerJoin(properties, eq(properties.id, offeringVariantPropertyValues.propertyId))
      .leftJoin(propertyValues, eq(propertyValues.id, offeringVariantPropertyValues.valueId))
      .leftJoin(valueUom, eq(valueUom.id, offeringVariantPropertyValues.uomId))
      .where(eq(offeringVariantPropertyValues.variantId, offeringVariants.id));
  }

  // The values the variant holds of its own for the properties it is not made from
  private propertyValuesJson() {
    const valueUom = alias(uom, 'value_uom');
    return this.db
      .select({
        json: sql`coalesce(json_agg(json_build_object(
          'propertyId', ${properties.id},
          'propertyName', ${properties.name},
          'valueId', ${propertyValues.id},
          'value', ${this.heldLabel(valueUom)},
          'valueCode', ${propertyValues.code}
        ) order by ${properties.name}, ${propertyValues.sortOrder}, ${offeringVariantPropertyValues.baseNumberValue}), '[]'::json)`,
      })
      .from(offeringVariantPropertyValues)
      .innerJoin(properties, eq(properties.id, offeringVariantPropertyValues.propertyId))
      .leftJoin(propertyValues, eq(propertyValues.id, offeringVariantPropertyValues.valueId))
      .leftJoin(valueUom, eq(valueUom.id, offeringVariantPropertyValues.uomId))
      .leftJoin(
        offeringProperties,
        and(
          eq(offeringProperties.offeringId, offeringVariants.offeringId),
          eq(offeringProperties.propertyId, offeringVariantPropertyValues.propertyId),
        ),
      )
      .where(
        and(
          eq(offeringVariantPropertyValues.variantId, offeringVariants.id),
          sql`${offeringProperties.isVariant} is not true`,
        ),
      );
  }

  // A variant's held value as people read it, its unit read through an alias since the variant's own row joins uom
  private heldLabel(valueUom: { symbol: AnyPgColumn }): SQL<string> {
    return sql<string>`coalesce(
      ${propertyValues.value},
      ${offeringVariantPropertyValues.textValue},
      trim_scale(${offeringVariantPropertyValues.numberValue})::text || coalesce(' ' || ${valueUom.symbol}, ''),
      case ${offeringVariantPropertyValues.booleanValue}
        when true then ${properties.trueLabel} when false then ${properties.falseLabel} end,
      ${offeringVariantPropertyValues.dateValue}::text
    )`;
  }

  async findCodesInOffering(offeringId: string, codes: string[]): Promise<string[]> {
    if (codes.length === 0) return [];

    const rows = await this.db
      .select({ code: offeringVariants.code })
      .from(offeringVariants)
      .where(and(eq(offeringVariants.offeringId, offeringId), inArray(offeringVariants.code, codes)));
    return rows.map((row) => row.code);
  }

  private tableSelection() {
    return {
      ...getColumns(offeringVariants),
      salesUomName: uom.name,
      taxClassName: taxClasses.name,
      values: sql<VariantValueRef[]>`(${this.valuesJson()})`,
      propertyValues: sql<VariantValueRef[]>`(${this.propertyValuesJson()})`,
      bomLineCount: this.db.$count(offeringBom, eq(offeringBom.variantId, offeringVariants.id)),
      canMarkActive: sql<boolean>`${offeringVariants.isActive} or ${this.db.$count(
        offeringBom,
        eq(offeringBom.variantId, offeringVariants.id),
      )} >= case ${offeringVariants.fulfilmentType} when ${FulfilmentTypeValues.SERVICE} then 0 else 1 end`.mapWith(
        Boolean,
      ),
      canDelete: notExists(
        this.db
          .select({ one: sql`1` })
          .from(checkoutLines)
          .innerJoin(checkouts, eq(checkouts.id, checkoutLines.checkoutId))
          .where(this.openCheckoutLineOf(offeringVariants.id)),
      ).mapWith(Boolean),
    };
  }

  // A line of a checkout still to become orders — open, or paid and not yet converted — for the variant
  private openCheckoutLineOf(variantId: string | AnyPgColumn): SQL | undefined {
    return and(
      eq(checkoutLines.offeringVariantId, variantId),
      inArray(checkouts.status, [CheckoutStatusValues.OPEN, CheckoutStatusValues.PAID]),
    );
  }

  private tableJoins(): RepositoryJoin[] {
    return [
      { table: uom, on: eq(uom.id, offeringVariants.salesUomId), type: 'inner' },
      { table: taxClasses, on: eq(taxClasses.id, offeringVariants.taxClassId), type: 'inner' },
      { table: offerings, on: eq(offerings.id, offeringVariants.offeringId), type: 'inner' },
    ];
  }

  // Counts the rows each of a variant's tabs lists: its bill-of-materials lines
  private counts() {
    return {
      bomLineCount: this.db.$count(offeringBom, eq(offeringBom.variantId, offeringVariants.id)),
    };
  }

  async findByIdWithNames(id: string): Promise<OfferingVariantTableRow | undefined> {
    const { result } = await this.findAllAndCount<OfferingVariantTableRow>({
      select: this.tableSelection(),
      joins: this.tableJoins(),
      where: eq(offeringVariants.id, id),
      limit: 1,
      offset: 0,
    });
    return result[0];
  }

  // Counts a variant's bill-of-materials lines, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<OfferingVariantCounts> {
    const counts = await this.findById<OfferingVariantCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Variant not found.');
    return counts;
  }

  // One page of an offering's variants, plus the unpaginated total for the table footer
  async findForTable(options: {
    where: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: OfferingVariantTableRow[]; count: number }> {
    return this.findAllAndCount<OfferingVariantTableRow>({
      select: this.tableSelection(),
      joins: this.tableJoins(),
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Every value the offering's variant options come in, ordered so a code can be assembled straight from it
  async findVariantOptionValues(offeringId: string): Promise<VariantOptionValueRow[]> {
    return this.db
      .select({
        id: offeringPropertyValues.id,
        propertyId: properties.id,
        propertyCode: properties.code,
        propertyName: properties.name,
        optionSortOrder: offeringProperties.sortOrder,
        ...heldValueSelection(offeringPropertyValues),
        value: heldValueLabelSql(offeringPropertyValues),
        code: propertyValues.code,
        uomSymbol: uom.symbol,
      })
      .from(offeringProperties)
      .innerJoin(properties, eq(properties.id, offeringProperties.propertyId))
      .innerJoin(
        offeringPropertyValues,
        and(
          eq(offeringPropertyValues.offeringId, offeringProperties.offeringId),
          eq(offeringPropertyValues.propertyId, offeringProperties.propertyId),
        ),
      )
      .leftJoin(propertyValues, eq(propertyValues.id, offeringPropertyValues.valueId))
      .leftJoin(uom, eq(uom.id, offeringPropertyValues.uomId))
      .where(and(eq(offeringProperties.offeringId, offeringId), eq(offeringProperties.isVariant, true)))
      .orderBy(
        asc(offeringProperties.sortOrder),
        asc(propertyValues.sortOrder),
        asc(offeringPropertyValues.baseNumberValue),
        asc(offeringPropertyValues.dateValue),
        asc(propertyValues.value),
      );
  }

  // Counts the properties the offering's variants are made from
  countVariantOptions(offeringId: string): Promise<number> {
    return this.db.$count(
      offeringProperties,
      and(eq(offeringProperties.offeringId, offeringId), eq(offeringProperties.isVariant, true)),
    );
  }

  // Active variants for a picker, joined to their offering so its name can label them; search matches the
  // offering name or the variant code, since the generic search only looks at the label column
  async findVariantsForSelect(
    page: SelectPageOptions,
    filters: { offeringId?: string; catalogId?: string },
  ): Promise<SelectQueryResult> {
    const { offeringId, catalogId } = filters;
    const conditions: SQL[] = [eq(offeringVariants.isActive, true), eq(offeringVariants.isOfferingActive, true)];
    if (offeringId) conditions.push(eq(offeringVariants.offeringId, offeringId));
    // A variant is listed once in a catalog
    if (catalogId) {
      conditions.push(
        sql`not exists (
        select 1 from ${catalogListings}
        where ${catalogListings.offeringVariantId} = ${offeringVariants.id}
          and ${catalogListings.catalogId} = ${catalogId}
      )` as SQL,
      );
    }
    return super.findForSelect({
      ...page,
      value: { default: 'id', allowed: { id: offeringVariants.id, code: offeringVariants.code } },
      label: { default: 'name', allowed: { name: offerings.name } },
      description: { default: null, allowed: { code: offeringVariants.code } },
      additionals: {
        allowed: {
          // Read off the cached column rather than re-joining the junctions, which is what that column is for
          facets: sql<string | null>`(
          select string_agg(entry->>'label', ' \u00b7 ')
          from jsonb_array_elements(${offeringVariants.properties}) facet,
               jsonb_array_elements(facet->'values') entry
          where (facet->>'isVariant')::boolean
        )`,
        },
      },
      orderBy: { default: 'name', allowed: { name: offerings.name, code: offeringVariants.code } },
      searchKeys: ['name', 'code'],
      joins: [{ table: offerings, on: eq(offerings.id, offeringVariants.offeringId), type: 'inner' }],
      conditions,
    });
  }

  // Rewrites the cached facets from the junctions in one statement, so the copy cannot disagree with them
  async refreshFacets(variantIds: string[]): Promise<void> {
    if (variantIds.length === 0) return;
    await this.db.update(offeringVariants).set(this.facets()).where(inArray(offeringVariants.id, variantIds));
  }

  // Rewrites the cached facets of every variant of an offering, after its properties or their values change
  async refreshFacetsOfOffering(offeringId: string): Promise<void> {
    await this.db.update(offeringVariants).set(this.facets()).where(eq(offeringVariants.offeringId, offeringId));
  }

  // Rewrites the cached facets of every variant showing a property, in one statement, after it or a value is renamed
  async refreshFacetsShowing(propertyCode: string): Promise<void> {
    await this.db
      .update(offeringVariants)
      .set(this.facets())
      .where(
        sql`${offeringVariants.properties} @> jsonb_build_array(jsonb_build_object('code', ${propertyCode}::text))`,
      );
  }

  // Rewrites the cached facets of every variant showing a number in a unit, after the unit's symbol or name changes
  async refreshFacetsUsingUnit(uomId: string): Promise<void> {
    const ownValue = this.db
      .select({ one: sql`1` })
      .from(offeringVariantPropertyValues)
      .where(
        and(
          eq(offeringVariantPropertyValues.variantId, offeringVariants.id),
          eq(offeringVariantPropertyValues.uomId, uomId),
        ),
      );
    const offeringValue = this.db
      .select({ one: sql`1` })
      .from(offeringPropertyValues)
      .where(
        and(
          eq(offeringPropertyValues.offeringId, offeringVariants.offeringId),
          eq(offeringPropertyValues.uomId, uomId),
        ),
      );
    await this.db
      .update(offeringVariants)
      .set(this.facets())
      .where(or(exists(ownValue), exists(offeringValue)));
  }

  // Rewrites the cached facets of every variant sold under a category or a category below it
  async refreshFacetsUnderCategory(categoryId: string): Promise<void> {
    const top = alias(categories, 'top');
    const under = this.db
      .select({ id: offerings.id })
      .from(offerings)
      .innerJoin(categories, eq(categories.id, offerings.categoryId))
      .innerJoin(top, sql`${top.path} @> ${categories.path}`)
      .where(eq(top.id, categoryId));
    await this.db.update(offeringVariants).set(this.facets()).where(inArray(offeringVariants.offeringId, under));
  }

  // Variant options for a picker, across every offering this workspace can reach; codes carry every value code, so
  // "masala" still finds hf-kichidi-250g-classic-masala
  findOptions(options: {
    search?: string;
    excludeIds?: string[];
    limit: number;
    offset: number;
  }): Promise<SelectQueryResult> {
    return this.findForSelect({
      value: { default: 'id', allowed: { id: offeringVariants.id } },
      label: { default: 'code', allowed: { code: offeringVariants.code } },
      search: options.search?.trim(),
      searchKeys: ['code', 'name'],
      limit: options.limit,
      offset: options.offset,
      excludeIds: options.excludeIds,
      withTotalCount: true,
      orderBy: { default: 'code', allowed: { code: offeringVariants.code, name: offerings.name } },
      joins: [{ table: offerings, on: eq(offerings.id, offeringVariants.offeringId), type: 'inner' }],
    });
  }

  // Which of these SKUs are already taken. Org-wide, matching the constraint — RLS scopes it.
  async findTakenCodes(codes: string[]): Promise<string[]> {
    if (codes.length === 0) return [];
    const rows = await this.db
      .select({ code: offeringVariants.code })
      .from(offeringVariants)
      .where(inArray(offeringVariants.code, codes));
    return rows.map((row) => row.code);
  }

  // The combination keys already taken on this offering, so those combinations can be skipped
  async findCombinationKeys(offeringId: string): Promise<string[]> {
    const rows = await this.db
      .select({ combinationKey: offeringVariants.combinationKey })
      .from(offeringVariants)
      .where(eq(offeringVariants.offeringId, offeringId));
    return rows.map((row) => row.combinationKey);
  }

  // The given variants, restricted to one offering — ids from another offering simply do not come back, so the caller
  // can compare counts rather than trusting the payload
  async findManyInOffering(offeringId: string, ids: string[]): Promise<VariantWithBomCount[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({
        ...getColumns(offeringVariants),
        bomLineCount: this.db.$count(offeringBom, eq(offeringBom.variantId, offeringVariants.id)),
      })
      .from(offeringVariants)
      .where(and(eq(offeringVariants.offeringId, offeringId), inArray(offeringVariants.id, ids)));
  }

  // The given variants of one offering, each with how many checkouts still to become orders hold it — ids from another
  // offering simply do not come back
  async findManyForDelete(offeringId: string, ids: string[]): Promise<VariantDeleteCheck[]> {
    const openCheckouts = this.db
      .select({ count: countDistinct(checkoutLines.checkoutId) })
      .from(checkoutLines)
      .innerJoin(checkouts, eq(checkouts.id, checkoutLines.checkoutId))
      .where(this.openCheckoutLineOf(offeringVariants.id));
    return this.db
      .select({
        id: offeringVariants.id,
        code: offeringVariants.code,
        openCheckouts: sql<number>`(${openCheckouts})`.mapWith(Number),
      })
      .from(offeringVariants)
      .where(and(eq(offeringVariants.offeringId, offeringId), inArray(offeringVariants.id, ids)));
  }

  // Reads only the columns the export file carries, skipping everything selection() derives
  async findForExport(offeringId: string, page: { limit: number; offset: number }): Promise<ExportVariantRow[]> {
    return this.db
      .select({
        code: offeringVariants.code,
        externalSku: offeringVariants.externalSku,
        values: sql<VariantValueRef[]>`(${this.valuesJson()})`,
        salesUomName: uom.name,
        taxClassName: taxClasses.name,
        isTaxClassOverridden: offeringVariants.isTaxClassOverridden,
        fulfilmentType: offeringVariants.fulfilmentType,
        isFulfilmentOverridden: offeringVariants.isFulfilmentOverridden,
        bomLineCount: this.db.$count(offeringBom, eq(offeringBom.variantId, offeringVariants.id)),
        isActive: offeringVariants.isActive,
        isOfferingActive: offeringVariants.isOfferingActive,
      })
      .from(offeringVariants)
      .innerJoin(uom, eq(uom.id, offeringVariants.salesUomId))
      .innerJoin(taxClasses, eq(taxClasses.id, offeringVariants.taxClassId))
      .where(eq(offeringVariants.offeringId, offeringId))
      .orderBy(asc(offeringVariants.code))
      .limit(page.limit)
      .offset(page.offset);
  }

  // Flips is_active on many variants at once; the caller has already checked each one may make the move
  async bulkSetStatus(ids: string[], isActive: boolean): Promise<void> {
    if (ids.length === 0) return;
    await this.db.update(offeringVariants).set({ isActive }).where(inArray(offeringVariants.id, ids));
  }

  // Sets a tax class on many variants at once.
  async bulkSetTaxClass(ids: string[], taxClassId: string, isTaxClassOverridden: boolean): Promise<void> {
    if (ids.length === 0) return;
    await this.db
      .update(offeringVariants)
      .set({ taxClassId, isTaxClassOverridden })
      .where(inArray(offeringVariants.id, ids));
  }

  async insertVariants(rows: NewOfferingVariant[]): Promise<OfferingVariant[]> {
    if (rows.length === 0) return [];
    return this.db.insert(offeringVariants).values(rows).returning();
  }

  async insertVariantValues(rows: NewOfferingVariantPropertyValue[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(offeringVariantPropertyValues).values(rows);
  }

  // BOM lines with the item and unit names the UI shows
  async findBomLines(variantIds: string[]) {
    if (variantIds.length === 0) return [];
    return this.db
      .select({
        id: offeringBom.id,
        variantId: offeringBom.variantId,
        inventoryItemId: offeringBom.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        inventoryItemSku: inventoryItems.sku,
        quantity: offeringBom.quantity,
        uomId: offeringBom.uomId,
        uomName: uom.name,
        sortOrder: offeringBom.sortOrder,
      })
      .from(offeringBom)
      .innerJoin(inventoryItems, eq(inventoryItems.id, offeringBom.inventoryItemId))
      .innerJoin(uom, eq(uom.id, offeringBom.uomId))
      .where(inArray(offeringBom.variantId, variantIds))
      .orderBy(asc(offeringBom.sortOrder));
  }

  // How many checkouts still to become orders hold this variant — their orders copy its bill of materials once paid
  async countOpenCheckouts(variantId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: countDistinct(checkoutLines.checkoutId) })
      .from(checkoutLines)
      .innerJoin(checkouts, eq(checkouts.id, checkoutLines.checkoutId))
      .where(this.openCheckoutLineOf(variantId));
    return row.count;
  }

  async countBomLines(variantId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(offeringBom)
      .where(eq(offeringBom.variantId, variantId));
    return row?.n ?? 0;
  }

  // Deletes the given variants at once; the caller has already checked each one may go
  async bulkDelete(ids: string[]): Promise<void> {
    await this.db.delete(offeringVariants).where(inArray(offeringVariants.id, ids));
  }

  // Clears what the given variants hold of their own for one property
  async deleteVariantValuesOfProperty(variantIds: string[], propertyId: string): Promise<void> {
    if (variantIds.length === 0) return;
    await this.db
      .delete(offeringVariantPropertyValues)
      .where(
        and(
          inArray(offeringVariantPropertyValues.variantId, variantIds),
          eq(offeringVariantPropertyValues.propertyId, propertyId),
        ),
      );
  }

  // The cached properties column as the junctions render it
  private facets() {
    return { properties: variantPropertiesSql() };
  }
}
