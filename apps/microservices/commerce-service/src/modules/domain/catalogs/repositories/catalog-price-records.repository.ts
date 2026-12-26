import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, gte, inArray, isNull, lte, ne, or, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  catalogPriceRecordScales,
  catalogPriceRecords,
  categories,
  type NewCatalogPriceRecordScale,
  offerings,
  offeringVariants,
  type PriceCalculation,
  type PriceElementSource,
  type PriceKeyField,
  type PriceScaleBasis,
  type PriceScaleType,
  parties,
  priceElements,
  priceLists,
  priceSearchSequenceSteps,
  pricingSchemeSteps,
  taxClasses,
  uom,
} from '@/db/schema';
import type { CatalogPriceRecordRow, CatalogPriceRecordScaleRow } from '../dto/entity/catalog-price-record.dto';

export interface RecordElementRef {
  id: string;
  name: string;
  source: PriceElementSource;
  calculation: PriceCalculation;
  scaleBasis: PriceScaleBasis;
  scaleType: PriceScaleType | null;
  isActive: boolean;
  priceSearchSequenceId: string | null;
}

export type RecordScaleInput = Pick<NewCatalogPriceRecordScale, 'scaleQuantity' | 'scaleValue' | 'amount' | 'percent'>;

export interface RecordKey {
  catalogId: string;
  priceElementId: string;
  partyId: string | null;
  siteId: string | null;
  priceListId: string | null;
  offeringVariantId: string | null;
  categoryId: string | null;
  taxClassId: string | null;
  departureCountryCode: string | null;
  departureRegion: string | null;
  destinationCountryCode: string | null;
  destinationRegion: string | null;
}

const recordUnit = alias(uom, 'record_unit');
const scaleUnit = alias(uom, 'scale_unit');

const sameOrNull = (column: AnyPgColumn, value: string | null) => (value === null ? isNull(column) : eq(column, value));

@Injectable()
export class CatalogPriceRecordsDomainRepository extends PrimaryBaseRepository<typeof catalogPriceRecords> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogPriceRecords);
  }

  async findDetailById(id: string): Promise<CatalogPriceRecordRow | undefined> {
    return this.findById<CatalogPriceRecordRow>(id, { select: this.selection(), joins: this.joins() });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: CatalogPriceRecordRow[]; count: number }> {
    return this.findAllAndCount<CatalogPriceRecordRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // Replaces a record's scales with the given ones
  async replaceScales(record: { id: string; salesOrganizationId: string }, scales: RecordScaleInput[]): Promise<void> {
    await this.db.delete(catalogPriceRecordScales).where(eq(catalogPriceRecordScales.priceRecordId, record.id));
    if (scales.length === 0) return;
    await this.db.insert(catalogPriceRecordScales).values(
      scales.map((scale) => ({
        ...scale,
        priceRecordId: record.id,
        salesOrganizationId: record.salesOrganizationId,
      })),
    );
  }

  // The scales of the given records
  async findScales(recordIds: string[]): Promise<CatalogPriceRecordScaleRow[]> {
    if (recordIds.length === 0) return [];
    return this.db
      .select({
        priceRecordId: catalogPriceRecordScales.priceRecordId,
        scaleQuantity: catalogPriceRecordScales.scaleQuantity,
        scaleValue: catalogPriceRecordScales.scaleValue,
        amount: catalogPriceRecordScales.amount,
        percent: catalogPriceRecordScales.percent,
      })
      .from(catalogPriceRecordScales)
      .where(inArray(catalogPriceRecordScales.priceRecordId, recordIds));
  }

  // A price element as a record needs it, when a pricing scheme's step applies it
  async findElementOnScheme(priceElementId: string, pricingSchemeId: string): Promise<RecordElementRef | undefined> {
    const [row] = await this.db
      .select({
        id: priceElements.id,
        name: priceElements.name,
        source: priceElements.source,
        calculation: priceElements.calculation,
        scaleBasis: priceElements.scaleBasis,
        scaleType: priceElements.scaleType,
        isActive: priceElements.isActive,
        priceSearchSequenceId: priceElements.priceSearchSequenceId,
      })
      .from(priceElements)
      .innerJoin(
        pricingSchemeSteps,
        and(
          eq(pricingSchemeSteps.priceElementId, priceElements.id),
          eq(pricingSchemeSteps.pricingSchemeId, pricingSchemeId),
        ),
      )
      .where(eq(priceElements.id, priceElementId))
      .limit(1);
    return row;
  }

  // The sets of key fields a search sequence looks for, one per step
  async findSequenceKeys(sequenceId: string): Promise<PriceKeyField[][]> {
    const rows = await this.db
      .select({ keyFields: priceSearchSequenceSteps.keyFields })
      .from(priceSearchSequenceSteps)
      .where(eq(priceSearchSequenceSteps.priceSearchSequenceId, sequenceId));
    return rows.map((row) => row.keyFields);
  }

  // Whether another record with the same key is valid on any day of the given period
  async overlaps(key: RecordKey, validFrom: string, validTo: string | null, excludeId?: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: catalogPriceRecords.id })
      .from(catalogPriceRecords)
      .where(
        and(
          eq(catalogPriceRecords.catalogId, key.catalogId),
          eq(catalogPriceRecords.priceElementId, key.priceElementId),
          sameOrNull(catalogPriceRecords.partyId, key.partyId),
          sameOrNull(catalogPriceRecords.siteId, key.siteId),
          sameOrNull(catalogPriceRecords.priceListId, key.priceListId),
          sameOrNull(catalogPriceRecords.offeringVariantId, key.offeringVariantId),
          sameOrNull(catalogPriceRecords.categoryId, key.categoryId),
          sameOrNull(catalogPriceRecords.taxClassId, key.taxClassId),
          sameOrNull(catalogPriceRecords.departureCountryCode, key.departureCountryCode),
          sameOrNull(catalogPriceRecords.departureRegion, key.departureRegion),
          sameOrNull(catalogPriceRecords.destinationCountryCode, key.destinationCountryCode),
          sameOrNull(catalogPriceRecords.destinationRegion, key.destinationRegion),
          validTo === null ? undefined : lte(catalogPriceRecords.validFrom, validTo),
          or(isNull(catalogPriceRecords.validTo), gte(catalogPriceRecords.validTo, validFrom)),
          excludeId ? ne(catalogPriceRecords.id, excludeId) : undefined,
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  // The units among the given ones that exist, by id with their names
  async findUnits(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db.select({ id: uom.id, name: uom.name }).from(uom).where(inArray(uom.id, ids));
    return new Map(rows.map((row) => [row.id, row.name]));
  }

  // A variant's sales unit and names, for saying what it can and cannot be counted in
  async findVariantUnit(
    offeringVariantId: string,
  ): Promise<{ offeringVariantId: string; salesUomId: string; code: string } | undefined> {
    const [row] = await this.db
      .select({
        offeringVariantId: offeringVariants.id,
        salesUomId: offeringVariants.salesUomId,
        code: offeringVariants.code,
      })
      .from(offeringVariants)
      .where(eq(offeringVariants.id, offeringVariantId))
      .limit(1);
    return row;
  }

  // Whether the named party, price list, variant, category and tax class exist in this organization
  async keyRefsExist(key: RecordKey): Promise<boolean> {
    const checks: Promise<unknown[]>[] = [];
    if (key.partyId) checks.push(this.db.select({ id: parties.id }).from(parties).where(eq(parties.id, key.partyId)));
    if (key.priceListId) {
      checks.push(
        this.db
          .select({ id: priceLists.id })
          .from(priceLists)
          .where(and(eq(priceLists.id, key.priceListId), eq(priceLists.isActive, true))),
      );
    }
    if (key.offeringVariantId) {
      checks.push(
        this.db
          .select({ id: offeringVariants.id })
          .from(offeringVariants)
          .where(eq(offeringVariants.id, key.offeringVariantId)),
      );
    }
    if (key.categoryId) {
      checks.push(this.db.select({ id: categories.id }).from(categories).where(eq(categories.id, key.categoryId)));
    }
    if (key.taxClassId) {
      checks.push(this.db.select({ id: taxClasses.id }).from(taxClasses).where(eq(taxClasses.id, key.taxClassId)));
    }
    const results = await Promise.all(checks);
    return results.every((rows) => rows.length > 0);
  }

  defaultOrder(): SQL[] {
    return [
      asc(priceElements.name),
      asc(offerings.name),
      asc(offeringVariants.code),
      asc(catalogPriceRecords.validFrom),
    ];
  }

  private selection() {
    return {
      ...getColumns(catalogPriceRecords),
      priceElementName: priceElements.name,
      priceElementKind: priceElements.kind,
      priceElementCalculation: priceElements.calculation,
      priceElementScaleBasis: priceElements.scaleBasis,
      priceElementScaleType: priceElements.scaleType,
      partyName: parties.displayName,
      priceListName: priceLists.name,
      variantCode: offeringVariants.code,
      offeringName: offerings.name,
      categoryName: categories.name,
      taxClassName: taxClasses.name,
      uomSymbol: recordUnit.symbol,
      scaleUomSymbol: scaleUnit.symbol,
    };
  }

  private joins(): RepositoryJoin[] {
    return [
      { table: priceElements, on: eq(priceElements.id, catalogPriceRecords.priceElementId), type: 'inner' },
      { table: parties, on: eq(parties.id, catalogPriceRecords.partyId) },
      { table: priceLists, on: eq(priceLists.id, catalogPriceRecords.priceListId) },
      { table: offeringVariants, on: eq(offeringVariants.id, catalogPriceRecords.offeringVariantId) },
      { table: offerings, on: eq(offerings.id, offeringVariants.offeringId) },
      { table: categories, on: eq(categories.id, catalogPriceRecords.categoryId) },
      { table: taxClasses, on: eq(taxClasses.id, catalogPriceRecords.taxClassId) },
      { table: recordUnit, on: eq(recordUnit.id, catalogPriceRecords.uomId) },
      { table: scaleUnit, on: eq(scaleUnit.id, catalogPriceRecords.scaleUomId) },
    ];
  }
}
