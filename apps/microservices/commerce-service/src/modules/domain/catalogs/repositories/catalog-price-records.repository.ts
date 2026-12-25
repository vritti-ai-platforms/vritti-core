import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, gte, isNull, lte, ne, or, type SQL } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import {
  catalogPriceRecords,
  categories,
  offerings,
  offeringVariants,
  type PriceCalculation,
  type PriceElementSource,
  type PriceSearchWhat,
  type PriceSearchWho,
  parties,
  priceElements,
  priceLists,
  priceSearchSequenceSteps,
  pricingSchemeSteps,
} from '@/db/schema';
import type { CatalogPriceRecordRow } from '../dto/entity/catalog-price-record.dto';

export interface RecordElementRef {
  id: string;
  name: string;
  source: PriceElementSource;
  calculation: PriceCalculation;
  isActive: boolean;
  priceSearchSequenceId: string | null;
}

export interface RecordKey {
  catalogId: string;
  priceElementId: string;
  partyId: string | null;
  siteId: string | null;
  priceListId: string | null;
  offeringVariantId: string | null;
  categoryId: string | null;
}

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

  // A price element as a record needs it, when a pricing scheme's step applies it
  async findElementOnScheme(priceElementId: string, pricingSchemeId: string): Promise<RecordElementRef | undefined> {
    const [row] = await this.db
      .select({
        id: priceElements.id,
        name: priceElements.name,
        source: priceElements.source,
        calculation: priceElements.calculation,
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

  // Whether a search sequence looks for records of this who-and-what
  async sequenceSearches(sequenceId: string, who: PriceSearchWho, what: PriceSearchWhat): Promise<boolean> {
    const [row] = await this.db
      .select({ id: priceSearchSequenceSteps.id })
      .from(priceSearchSequenceSteps)
      .where(
        and(
          eq(priceSearchSequenceSteps.priceSearchSequenceId, sequenceId),
          eq(priceSearchSequenceSteps.who, who),
          eq(priceSearchSequenceSteps.what, what),
        ),
      )
      .limit(1);
    return row !== undefined;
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
          validTo === null ? undefined : lte(catalogPriceRecords.validFrom, validTo),
          or(isNull(catalogPriceRecords.validTo), gte(catalogPriceRecords.validTo, validFrom)),
          excludeId ? ne(catalogPriceRecords.id, excludeId) : undefined,
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  // Whether the named party, price list, variant and category exist in this organization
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
      partyName: parties.displayName,
      priceListName: priceLists.name,
      variantCode: offeringVariants.code,
      offeringName: offerings.name,
      categoryName: categories.name,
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
    ];
  }
}
