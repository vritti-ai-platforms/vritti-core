import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  catalogListings,
  catalogPriceRecordScales,
  catalogPriceRecords,
  categories,
  inventoryItems,
  inventoryItemUomConversions,
  offeringBom,
  offerings,
  offeringVariants,
  priceElements,
  priceExclusionGroupElements,
  priceListMembers,
  priceSearchSequenceSteps,
  pricingSchemeExclusions,
  pricingSchemeSteps,
  stockUnitsPerUnit,
  type UomMeasure,
  uom,
  uomDimensions,
} from '@/db/schema';
import type { EngineElement, EngineExclusion, EngineRecord, EngineStep } from '../pricing/price-engine';

export interface PricingListingRow {
  listingId: string;
  offeringVariantId: string;
  offeringId: string;
  code: string;
  offeringName: string;
  salesUomId: string;
  taxClassId: string;
  categoryId: string | null;
  isSellable: boolean;
  deliveringSiteId: string | null;
  // The MRP of one sales unit, as the variant holds it
  mrpAmount: bigint | null;
  mrpCurrencyCode: string | null;
}

// What is known about counting a variant in another unit. The two units' own sizes tell when they share a group; a
// variant made of one item also has that item's sizes, in stock units, of the unit and of the unit its line is in
export interface VariantUnitSizeRow {
  offeringVariantId: string;
  uomId: string;
  unitGroupId: string;
  unitBaseUomQty: number;
  unitUomQty: number;
  salesUomId: string;
  salesGroupId: string;
  salesBaseUomQty: number;
  salesUomQty: number;
  itemLines: number;
  itemQuantity: number | null;
  stockUnitsPerItemUnit: string | null;
  stockUnitsPerUnit: string | null;
}

// A unit of the organization's weights or volumes: what it measures and the sizes that say how many grams or
// millilitres one of it comes to
export interface MeasureUnitRow {
  uomId: string;
  measure: UomMeasure;
  measureBaseSize: string;
  baseUomQty: number;
  uomQty: number;
}

// One item a variant is made of, with what tells how much stock one sales unit holds and its weight and volume: how
// much of the item in the line's unit, that unit's size in stock units, the item's figures per stock unit and the
// figures of the line's unit where it is a pack with its own. Weights are in grams and volumes in millilitres
export interface VariantContentRow {
  offeringVariantId: string;
  inventoryItemId: string;
  quantity: string;
  stockUnitsPerItemUnit: string | null;
  itemWeight: number | null;
  itemNetWeight: number | null;
  itemVolume: number | null;
  packWeight: number | null;
  packVolume: number | null;
}

// A variant a catalog lists for sale that is made of one stock item and nothing else, with how much of the item one
// sales unit holds
export interface ListedItemVariantRow {
  inventoryItemId: string;
  offeringVariantId: string;
  offeringId: string;
  code: string;
  offeringName: string;
  quantity: string;
  stockUnitsPerItemUnit: string | null;
}

// The buyer and line values a record's key columns can hold to be of use to a pricing run
export interface PricingRecordKeys {
  partyId: string | null;
  siteId: string | null;
  priceListIds: string[];
  offeringVariantIds: string[];
  categoryIds: string[];
  taxClassIds: string[];
}

// Reads what the price engine needs: a catalog's records and everything they are matched against
@Injectable()
export class CatalogPricingDomainRepository extends PrimaryBaseRepository<typeof catalogPriceRecords> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogPriceRecords);
  }

  // A pricing scheme's steps with each element and where that element's records are searched
  async findSchemeSteps(pricingSchemeId: string): Promise<EngineStep[]> {
    const steps = await this.db
      .select({
        stepNumber: pricingSchemeSteps.stepNumber,
        kind: pricingSchemeSteps.kind,
        label: pricingSchemeSteps.label,
        fromStepNumber: pricingSchemeSteps.fromStepNumber,
        toStepNumber: pricingSchemeSteps.toStepNumber,
        isManual: pricingSchemeSteps.isManual,
        isRequired: pricingSchemeSteps.isRequired,
        isStatistical: pricingSchemeSteps.isStatistical,
        elementId: priceElements.id,
        elementName: priceElements.name,
        elementKind: priceElements.kind,
        elementSource: priceElements.source,
        elementCalculation: priceElements.calculation,
        elementScaleBasis: priceElements.scaleBasis,
        elementScaleType: priceElements.scaleType,
        elementIsActive: priceElements.isActive,
        searchSequenceId: priceElements.priceSearchSequenceId,
      })
      .from(pricingSchemeSteps)
      .leftJoin(priceElements, eq(priceElements.id, pricingSchemeSteps.priceElementId))
      .where(eq(pricingSchemeSteps.pricingSchemeId, pricingSchemeId))
      .orderBy(asc(pricingSchemeSteps.stepNumber));

    const sequenceIds = [...new Set(steps.flatMap((step) => (step.searchSequenceId ? [step.searchSequenceId] : [])))];
    const searches =
      sequenceIds.length === 0
        ? []
        : await this.db
            .select({
              sequenceId: priceSearchSequenceSteps.priceSearchSequenceId,
              keyFields: priceSearchSequenceSteps.keyFields,
              isExclusive: priceSearchSequenceSteps.isExclusive,
            })
            .from(priceSearchSequenceSteps)
            .where(inArray(priceSearchSequenceSteps.priceSearchSequenceId, sequenceIds))
            .orderBy(asc(priceSearchSequenceSteps.priceSearchSequenceId), asc(priceSearchSequenceSteps.sortOrder));

    return steps
      .filter((step) => step.elementId === null || step.elementIsActive)
      .map((step) => {
        const element: EngineElement | null =
          step.elementId &&
          step.elementName &&
          step.elementKind &&
          step.elementSource &&
          step.elementCalculation &&
          step.elementScaleBasis
            ? {
                id: step.elementId,
                name: step.elementName,
                kind: step.elementKind,
                source: step.elementSource,
                calculation: step.elementCalculation,
                scaleBasis: step.elementScaleBasis,
                scaleType: step.elementScaleType,
                search: searches
                  .filter((search) => search.sequenceId === step.searchSequenceId)
                  .map((search) => ({ keyFields: search.keyFields, isExclusive: search.isExclusive })),
              }
            : null;
        return {
          stepNumber: step.stepNumber,
          kind: step.kind,
          element,
          label: step.label,
          fromStepNumber: step.fromStepNumber,
          toStepNumber: step.toStepNumber,
          isManual: step.isManual,
          isRequired: step.isRequired,
          isStatistical: step.isStatistical,
        };
      });
  }

  // A pricing scheme's exclusion rules in the order they apply, each with the price elements of its groups
  async findExclusions(pricingSchemeId: string): Promise<EngineExclusion[]> {
    const rules = await this.db
      .select({
        procedure: pricingSchemeExclusions.procedure,
        groupId: pricingSchemeExclusions.priceExclusionGroupId,
        secondGroupId: pricingSchemeExclusions.secondPriceExclusionGroupId,
      })
      .from(pricingSchemeExclusions)
      .where(eq(pricingSchemeExclusions.pricingSchemeId, pricingSchemeId))
      .orderBy(asc(pricingSchemeExclusions.sortOrder));
    if (rules.length === 0) return [];

    const groupIds = [
      ...new Set(rules.flatMap((rule) => (rule.secondGroupId ? [rule.groupId, rule.secondGroupId] : [rule.groupId]))),
    ];
    const members = await this.db
      .select({
        groupId: priceExclusionGroupElements.priceExclusionGroupId,
        priceElementId: priceExclusionGroupElements.priceElementId,
      })
      .from(priceExclusionGroupElements)
      .where(inArray(priceExclusionGroupElements.priceExclusionGroupId, groupIds));
    const elementsOf = (groupId: string | null) =>
      members.flatMap((member) => (member.groupId === groupId ? [member.priceElementId] : []));

    return rules.map((rule) => ({
      procedure: rule.procedure,
      elementIds: elementsOf(rule.groupId),
      secondElementIds: elementsOf(rule.secondGroupId),
    }));
  }

  // A catalog's listings of the given variants, each with its offering, category and MRP
  async findListings(catalogId: string, variantCodes: string[]): Promise<PricingListingRow[]> {
    if (variantCodes.length === 0) return [];
    return this.db
      .select({
        listingId: catalogListings.id,
        offeringVariantId: offeringVariants.id,
        offeringId: offerings.id,
        code: offeringVariants.code,
        offeringName: offerings.name,
        salesUomId: offeringVariants.salesUomId,
        taxClassId: offeringVariants.taxClassId,
        categoryId: offerings.categoryId,
        isSellable: sql<boolean>`${catalogListings.isActive} and ${offeringVariants.isActive} and ${offeringVariants.isOfferingActive}`,
        deliveringSiteId: catalogListings.deliveringSiteId,
        mrpAmount: offeringVariants.mrpAmount,
        mrpCurrencyCode: offeringVariants.mrpCurrencyCode,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .where(and(eq(catalogListings.catalogId, catalogId), inArray(offeringVariants.code, variantCodes)));
  }

  // Each given category with its ancestors, nearest first
  async findCategoryChains(categoryIds: string[]): Promise<Map<string, string[]>> {
    const chains = new Map<string, string[]>();
    if (categoryIds.length === 0) return chains;
    const leaf = alias(categories, 'leaf');
    const rows = await this.db
      .select({ categoryId: leaf.id, ancestorId: categories.id })
      .from(categories)
      .innerJoin(leaf, sql`${categories.path} @> ${leaf.path}`)
      .where(inArray(leaf.id, categoryIds))
      .orderBy(asc(leaf.id), sql`nlevel(${categories.path}) desc`);
    for (const row of rows) {
      const chain = chains.get(row.categoryId);
      if (chain) chain.push(row.ancestorId);
      else chains.set(row.categoryId, [row.ancestorId]);
    }
    return chains;
  }

  // Each given variant against each given unit, with the sizes that say how many of the unit one sales unit comes to;
  // the arithmetic is the service's
  async findUnitSizes(offeringVariantIds: string[], uomIds: string[]): Promise<VariantUnitSizeRow[]> {
    if (offeringVariantIds.length === 0 || uomIds.length === 0) return [];
    const unit = alias(uom, 'record_unit');
    const salesUnit = alias(uom, 'sales_unit');
    const itemUnit = alias(uom, 'item_unit');
    const item = { id: inventoryItems.id, uomId: inventoryItems.uomId };
    return this.db
      .select({
        offeringVariantId: offeringVariants.id,
        uomId: unit.id,
        unitGroupId: sql<string>`coalesce(${unit.baseUnitId}, ${unit.id})`,
        unitBaseUomQty: unit.baseUomQty,
        unitUomQty: unit.uomQty,
        salesUomId: salesUnit.id,
        salesGroupId: sql<string>`coalesce(${salesUnit.baseUnitId}, ${salesUnit.id})`,
        salesBaseUomQty: salesUnit.baseUomQty,
        salesUomQty: salesUnit.uomQty,
        itemLines: this.itemLinesOfVariant(),
        itemQuantity: offeringBom.quantity,
        stockUnitsPerItemUnit: stockUnitsPerUnit(item, itemUnit),
        stockUnitsPerUnit: stockUnitsPerUnit(item, unit),
      })
      .from(offeringVariants)
      .innerJoin(salesUnit, eq(salesUnit.id, offeringVariants.salesUomId))
      .innerJoin(unit, inArray(unit.id, uomIds))
      .leftJoin(offeringBom, eq(offeringBom.variantId, offeringVariants.id))
      .leftJoin(inventoryItems, eq(inventoryItems.id, offeringBom.inventoryItemId))
      .leftJoin(itemUnit, eq(itemUnit.id, offeringBom.uomId))
      .where(inArray(offeringVariants.id, offeringVariantIds));
  }

  // Those of the given units that are weights or volumes
  async findMeasureUnits(uomIds: string[]): Promise<MeasureUnitRow[]> {
    if (uomIds.length === 0) return [];
    const rows = await this.db
      .select({
        uomId: uom.id,
        measure: uomDimensions.measure,
        measureBaseSize: uomDimensions.measureBaseSize,
        baseUomQty: uom.baseUomQty,
        uomQty: uom.uomQty,
      })
      .from(uom)
      .innerJoin(uomDimensions, eq(uomDimensions.id, uom.dimensionId))
      .where(and(inArray(uom.id, uomIds), isNotNull(uomDimensions.measure)));
    return rows.flatMap((row) =>
      row.measure === null || row.measureBaseSize === null
        ? []
        : [{ ...row, measure: row.measure, measureBaseSize: row.measureBaseSize }],
    );
  }

  // The variants a catalog has on sale that are made of one of the given items and nothing else
  findListedVariantsOfItems(catalogId: string, inventoryItemIds: string[]): Promise<ListedItemVariantRow[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    const itemUnit = alias(uom, 'item_unit');
    const item = { id: inventoryItems.id, uomId: inventoryItems.uomId };
    return this.db
      .selectDistinct({
        inventoryItemId: offeringBom.inventoryItemId,
        offeringVariantId: offeringVariants.id,
        offeringId: offerings.id,
        code: offeringVariants.code,
        offeringName: offerings.name,
        quantity: sql<string>`${offeringBom.quantity}::text`,
        stockUnitsPerItemUnit: stockUnitsPerUnit(item, itemUnit),
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .innerJoin(offeringBom, eq(offeringBom.variantId, offeringVariants.id))
      .innerJoin(inventoryItems, eq(inventoryItems.id, offeringBom.inventoryItemId))
      .innerJoin(itemUnit, eq(itemUnit.id, offeringBom.uomId))
      .where(
        and(
          eq(catalogListings.catalogId, catalogId),
          eq(catalogListings.isActive, true),
          eq(offeringVariants.isActive, true),
          eq(offeringVariants.isOfferingActive, true),
          inArray(offeringBom.inventoryItemId, inventoryItemIds),
          eq(this.itemLinesOfVariant(), 1),
        ),
      );
  }

  // The items each given variant is made of, with what tells the stock, weight and volume of one sales unit; the
  // arithmetic is the service's
  findVariantContents(offeringVariantIds: string[]): Promise<VariantContentRow[]> {
    if (offeringVariantIds.length === 0) return Promise.resolve([]);
    const itemUnit = alias(uom, 'item_unit');
    const pack = alias(inventoryItemUomConversions, 'pack');
    const item = { id: inventoryItems.id, uomId: inventoryItems.uomId };
    return this.db
      .select({
        offeringVariantId: offeringBom.variantId,
        inventoryItemId: offeringBom.inventoryItemId,
        quantity: sql<string>`${offeringBom.quantity}::text`,
        stockUnitsPerItemUnit: stockUnitsPerUnit(item, itemUnit),
        itemWeight: inventoryItems.weight,
        itemNetWeight: inventoryItems.netWeight,
        itemVolume: inventoryItems.volume,
        packWeight: pack.weight,
        packVolume: pack.volume,
      })
      .from(offeringBom)
      .innerJoin(inventoryItems, eq(inventoryItems.id, offeringBom.inventoryItemId))
      .innerJoin(itemUnit, eq(itemUnit.id, offeringBom.uomId))
      .leftJoin(pack, and(eq(pack.inventoryItemId, offeringBom.inventoryItemId), eq(pack.uomId, offeringBom.uomId)))
      .where(inArray(offeringBom.variantId, offeringVariantIds));
  }

  // The price lists a party and a site are in for a catalog
  async findPriceListIds(catalogId: string, partyId: string | null, siteId: string | null): Promise<string[]> {
    const members = [
      partyId ? eq(priceListMembers.partyId, partyId) : undefined,
      siteId ? eq(priceListMembers.siteId, siteId) : undefined,
    ].filter((condition) => condition !== undefined);
    if (members.length === 0) return [];
    const rows = await this.db
      .select({ priceListId: priceListMembers.priceListId })
      .from(priceListMembers)
      .where(and(eq(priceListMembers.catalogId, catalogId), or(...members)));
    return [...new Set(rows.map((row) => row.priceListId))];
  }

  // A catalog's records for the given elements that are valid on a day and can match the buyer and the lines being
  // priced, each with its scales. A key column a record leaves empty matches anyone; a filled one must be among the
  // values on offer, so the rows read grow with the lines priced, not with the catalog
  async findRecords(
    catalogId: string,
    priceElementIds: string[],
    onDate: string,
    keys: PricingRecordKeys,
  ): Promise<EngineRecord[]> {
    if (priceElementIds.length === 0) return [];
    const oneOf = (column: AnyPgColumn, values: string[]) =>
      values.length === 0 ? isNull(column) : or(isNull(column), inArray(column, values));
    const records = await this.db
      .select({
        id: catalogPriceRecords.id,
        priceElementId: catalogPriceRecords.priceElementId,
        keyFields: catalogPriceRecords.keyFields,
        partyId: catalogPriceRecords.partyId,
        siteId: catalogPriceRecords.siteId,
        priceListId: catalogPriceRecords.priceListId,
        offeringVariantId: catalogPriceRecords.offeringVariantId,
        categoryId: catalogPriceRecords.categoryId,
        taxClassId: catalogPriceRecords.taxClassId,
        amount: catalogPriceRecords.amount,
        percent: catalogPriceRecords.percent,
        perQuantity: catalogPriceRecords.perQuantity,
        uomId: catalogPriceRecords.uomId,
        scaleUomId: catalogPriceRecords.scaleUomId,
        scaleType: catalogPriceRecords.scaleType,
      })
      .from(catalogPriceRecords)
      .where(
        and(
          eq(catalogPriceRecords.catalogId, catalogId),
          inArray(catalogPriceRecords.priceElementId, priceElementIds),
          lte(catalogPriceRecords.validFrom, onDate),
          or(isNull(catalogPriceRecords.validTo), gte(catalogPriceRecords.validTo, onDate)),
          oneOf(catalogPriceRecords.partyId, keys.partyId ? [keys.partyId] : []),
          oneOf(catalogPriceRecords.siteId, keys.siteId ? [keys.siteId] : []),
          oneOf(catalogPriceRecords.priceListId, keys.priceListIds),
          oneOf(catalogPriceRecords.offeringVariantId, keys.offeringVariantIds),
          oneOf(catalogPriceRecords.categoryId, keys.categoryIds),
          oneOf(catalogPriceRecords.taxClassId, keys.taxClassIds),
        ),
      );
    if (records.length === 0) return [];

    const scales = await this.db
      .select({
        priceRecordId: catalogPriceRecordScales.priceRecordId,
        scaleQuantity: catalogPriceRecordScales.scaleQuantity,
        scaleValue: catalogPriceRecordScales.scaleValue,
        amount: catalogPriceRecordScales.amount,
        percent: catalogPriceRecordScales.percent,
      })
      .from(catalogPriceRecordScales)
      .where(
        inArray(
          catalogPriceRecordScales.priceRecordId,
          records.map((record) => record.id),
        ),
      );
    // A scale's level is its quantity, or its value in minor units
    return records.map((record) => ({
      ...record,
      scales: scales.flatMap((scale) => {
        if (scale.priceRecordId !== record.id) return [];
        const level = scale.scaleQuantity === null ? scale.scaleValue?.toString() : scale.scaleQuantity;
        return level === undefined ? [] : [{ level, amount: scale.amount, percent: scale.percent }];
      }),
    }));
  }

  // How many item lines the variant of the query around it is made of
  private itemLinesOfVariant(): SQL<number> {
    const variantLines = alias(offeringBom, 'variant_lines');
    const lines = this.db
      .select({ count: count() })
      .from(variantLines)
      .where(eq(variantLines.variantId, offeringVariants.id));
    return sql<number>`(${lines})`.mapWith(Number);
  }
}
