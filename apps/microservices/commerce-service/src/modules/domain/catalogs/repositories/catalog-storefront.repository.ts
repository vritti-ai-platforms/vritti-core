import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, inArray, isNull, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  catalogListings,
  offerings,
  offeringVariants,
  type PropertyType,
  PropertyTypeValues,
  properties,
  uom,
  type VariantProperty,
} from '@/db/schema';
import type { ListingFilterRow } from '../dto/entity/listing-filter.dto';
import type { ListingFilterSelectionDto } from '../dto/request/listing-query.dto';

// A listing a storefront may show, before the catalog's pricing scheme has priced it
export interface StorefrontListingLine {
  id: string;
  offeringId: string;
  offeringVariantId: string;
  code: string;
  name: string;
  properties: VariantProperty[];
  createdAt: Date;
}

// Reads the listings a catalog offers a storefront: live variants of live offerings on listings that are switched on.
// What a variant shows comes from its cached properties column alone
@Injectable()
export class CatalogStorefrontDomainRepository extends PrimaryBaseRepository<typeof catalogListings> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogListings);
  }

  // Every listing a catalog offers that passes the filters, oldest listing of a variant first so each variant
  // appears once in the order asked for
  async findLines(
    catalogId: string,
    options: { filters?: ListingFilterSelectionDto[]; codes?: string[]; offeringId?: string; newestFirst?: boolean },
  ): Promise<StorefrontListingLine[]> {
    if (options.codes && options.codes.length === 0) return [];
    const rows = await this.db
      .select({
        id: catalogListings.id,
        offeringId: offeringVariants.offeringId,
        offeringVariantId: catalogListings.offeringVariantId,
        code: offeringVariants.code,
        name: offerings.name,
        properties: offeringVariants.properties,
        createdAt: catalogListings.createdAt,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .where(
        and(
          eq(catalogListings.catalogId, catalogId),
          CatalogStorefrontDomainRepository.onSale(),
          options.codes ? inArray(offeringVariants.code, options.codes) : undefined,
          options.offeringId ? eq(offeringVariants.offeringId, options.offeringId) : undefined,
          ...(options.filters ?? []).map((selection) => CatalogStorefrontDomainRepository.filterPredicate(selection)),
        ),
      )
      .orderBy(
        ...(options.newestFirst ? [desc(catalogListings.createdAt)] : [asc(offeringVariants.code)]),
        asc(catalogListings.id),
      );

    // A variant listed at several MRPs is one product on a storefront
    const seen = new Set<string>();
    return rows.filter((row) => (seen.has(row.code) ? false : seen.add(row.code)));
  }

  // Every value of every property the listings a catalog offers show, with how many variants show it. Free text is
  // left out: nothing filters by it
  findFilterRows(catalogId: string): Promise<ListingFilterRow[]> {
    const shown = sql`shown.item`;
    const held = sql`held.item`;
    return this.db
      .select({
        code: properties.code,
        name: properties.name,
        type: properties.type,
        isVariant: sql<boolean>`bool_or((${shown}->>'isVariant')::boolean)`,
        sortOrder: properties.sortOrder,
        unitSymbol: uom.symbol,
        unitName: uom.name,
        valueKey: sql<string>`${held}->>'key'`,
        valueLabel: sql<string>`min(${held}->>'label')`,
        valueSortOrder: sql<number | null>`min((${held}->>'sortOrder')::int)`,
        baseNumber: sql<string | null>`${held}->>'baseNumber'`,
        date: sql<string | null>`${held}->>'date'`,
        count: sql<number>`count(distinct ${offeringVariants.id})::int`,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .crossJoin(sql`jsonb_array_elements(${offeringVariants.properties}) as shown(item)`)
      .crossJoin(sql`jsonb_array_elements(${shown}->'values') as held(item)`)
      .innerJoin(properties, sql`${properties.code} = ${shown}->>'code'`)
      .leftJoin(uom, and(eq(uom.dimensionId, properties.uomDimensionId), isNull(uom.baseUnitId)))
      .where(
        and(
          eq(catalogListings.catalogId, catalogId),
          CatalogStorefrontDomainRepository.onSale(),
          ne(properties.type, PropertyTypeValues.TEXT),
        ),
      )
      .groupBy(properties.id, uom.id, sql`${held}->>'key'`, sql`${held}->>'baseNumber'`, sql`${held}->>'date'`)
      .orderBy(desc(sql`bool_or((${shown}->>'isVariant')::boolean)`), asc(properties.sortOrder), asc(properties.code));
  }

  // A listing that is switched on, for a live variant of a live offering
  private static onSale(): SQL {
    return and(
      eq(catalogListings.isActive, true),
      eq(offeringVariants.isActive, true),
      eq(offeringVariants.isOfferingActive, true),
    ) as SQL;
  }

  // What one selection asks of a variant: one of the picked values, and a value inside each range given
  private static filterPredicate(selection: ListingFilterSelectionDto): SQL | undefined {
    const picked = (selection.values ?? []).map(
      (key) => sql`${offeringVariants.properties} @> jsonb_build_array(jsonb_build_object(
        'code', ${selection.code}::text,
        'values', jsonb_build_array(jsonb_build_object('key', ${key}::text))
      ))`,
    );
    return and(
      picked.length > 0 ? sql`(${sql.join(picked, sql` or `)})` : undefined,
      CatalogStorefrontDomainRepository.inRange(
        selection.code,
        PropertyTypeValues.NUMBER,
        selection.min,
        selection.max,
      ),
      CatalogStorefrontDomainRepository.inRange(selection.code, PropertyTypeValues.DATE, selection.from, selection.to),
    );
  }

  // Whether a variant shows a number or a date of the property between two ends, either of which may be open
  private static inRange(
    code: string,
    type: PropertyType,
    lowest: string | undefined,
    highest: string | undefined,
  ): SQL | undefined {
    if (lowest === undefined && highest === undefined) return undefined;
    const value =
      type === PropertyTypeValues.NUMBER ? sql`(held.item->>'baseNumber')::numeric` : sql`(held.item->>'date')::date`;
    const end = (bound: string) => (type === PropertyTypeValues.NUMBER ? sql`${bound}::numeric` : sql`${bound}::date`);
    return sql`exists (
      select 1
      from jsonb_array_elements(${offeringVariants.properties}) as shown(item),
           jsonb_array_elements(shown.item->'values') as held(item)
      where shown.item->>'code' = ${code}::text
        and shown.item->>'type' = ${type}::text
        ${lowest === undefined ? sql`` : sql`and ${value} >= ${end(lowest)}`}
        ${highest === undefined ? sql`` : sql`and ${value} <= ${end(highest)}`}
    )`;
  }
}
