import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  catalogListings,
  offeringAttributes,
  offeringAttributeValues,
  offeringDimensions,
  offeringDimensionValues,
  offerings,
  offeringVariantAttributeValues,
  offeringVariants,
  offeringVariantValues,
  type VariantFacet,
} from '@/db/schema';
import type { ListingFilterRow } from '../dto/entity/listing-filter.dto';

export interface VariantSiblingRow {
  variantId: string;
  code: string;
  dimensionCode: string;
  dimensionName: string;
  dimensionSortOrder: number;
  valueCode: string;
  valueName: string;
  valueSortOrder: number;
}

export interface ListingFilterSelection {
  code: string;
  values: string[];
}

// A listing a storefront may show, before the catalog's pricing scheme has priced it
export interface StorefrontListingLine {
  id: string;
  offeringId: string;
  offeringVariantId: string;
  code: string;
  name: string;
  dimensions: VariantFacet[];
  attributes: VariantFacet[];
  createdAt: Date;
}

// Reads the listings a catalog offers a storefront: live variants of live offerings on listings that are switched on
@Injectable()
export class CatalogStorefrontDomainRepository extends PrimaryBaseRepository<typeof catalogListings> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogListings);
  }

  // Every listing a catalog offers that passes the filters, oldest listing of a variant first so each variant
  // appears once in the order asked for
  async findLines(
    catalogId: string,
    options: { filters?: ListingFilterSelection[]; codes?: string[]; offeringId?: string; newestFirst?: boolean },
  ): Promise<StorefrontListingLine[]> {
    if (options.codes && options.codes.length === 0) return [];
    const rows = await this.db
      .select({
        id: catalogListings.id,
        offeringId: offeringVariants.offeringId,
        offeringVariantId: catalogListings.offeringVariantId,
        code: offeringVariants.code,
        name: offerings.name,
        dimensions: offeringVariants.dimensions,
        attributes: offeringVariants.attributes,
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
          CatalogStorefrontDomainRepository.filtersWhere(options.filters ?? []),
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

  // Every variant of one offering a catalog offers, each with the value it carries on each axis
  findAvailableSiblings(catalogId: string, offeringId: string): Promise<VariantSiblingRow[]> {
    return this.db
      .selectDistinct({
        variantId: offeringVariants.id,
        code: offeringVariants.code,
        dimensionCode: offeringDimensions.code,
        dimensionName: offeringDimensions.name,
        dimensionSortOrder: offeringDimensions.sortOrder,
        valueCode: offeringDimensionValues.code,
        valueName: offeringDimensionValues.value,
        valueSortOrder: offeringDimensionValues.sortOrder,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .innerJoin(offeringVariantValues, eq(offeringVariantValues.variantId, offeringVariants.id))
      .innerJoin(offeringDimensions, eq(offeringDimensions.id, offeringVariantValues.dimensionId))
      .innerJoin(offeringDimensionValues, eq(offeringDimensionValues.id, offeringVariantValues.valueId))
      .where(
        and(
          eq(catalogListings.catalogId, catalogId),
          CatalogStorefrontDomainRepository.onSale(),
          eq(offeringVariants.offeringId, offeringId),
        ),
      )
      .orderBy(asc(offeringDimensions.sortOrder), asc(offeringDimensionValues.sortOrder));
  }

  // The dimension groups present on the listings a catalog offers, with a count per value
  findListingDimensions(catalogId: string): Promise<ListingFilterRow[]> {
    return this.db
      .select({
        code: offeringDimensions.code,
        name: sql<string>`(array_agg(${offeringDimensions.name} order by ${offeringDimensions.sortOrder}, ${offeringDimensions.id}))[1]`,
        sortOrder: sql<number>`min(${offeringDimensions.sortOrder})::int`,
        valueCode: offeringDimensionValues.code,
        valueName: sql<string>`(array_agg(${offeringDimensionValues.value} order by ${offeringDimensionValues.sortOrder}, ${offeringDimensionValues.id}))[1]`,
        valueSortOrder: sql<number>`min(${offeringDimensionValues.sortOrder})::int`,
        count: sql<number>`count(distinct ${offeringVariants.id})::int`,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .innerJoin(offeringVariantValues, eq(offeringVariantValues.variantId, offeringVariants.id))
      .innerJoin(offeringDimensions, eq(offeringDimensions.id, offeringVariantValues.dimensionId))
      .innerJoin(offeringDimensionValues, eq(offeringDimensionValues.id, offeringVariantValues.valueId))
      .where(and(eq(catalogListings.catalogId, catalogId), CatalogStorefrontDomainRepository.onSale()))
      .groupBy(offeringDimensions.code, offeringDimensionValues.code)
      .orderBy(
        sql`min(${offeringDimensions.sortOrder})`,
        offeringDimensions.code,
        sql`min(${offeringDimensionValues.sortOrder})`,
        offeringDimensionValues.code,
      );
  }

  // The attribute groups, same shape and same grouping rule
  findListingAttributes(catalogId: string): Promise<ListingFilterRow[]> {
    return this.db
      .select({
        code: offeringAttributes.code,
        name: sql<string>`(array_agg(${offeringAttributes.name} order by ${offeringAttributes.sortOrder}, ${offeringAttributes.id}))[1]`,
        sortOrder: sql<number>`min(${offeringAttributes.sortOrder})::int`,
        valueCode: offeringAttributeValues.code,
        valueName: sql<string>`(array_agg(${offeringAttributeValues.value} order by ${offeringAttributeValues.sortOrder}, ${offeringAttributeValues.id}))[1]`,
        valueSortOrder: sql<number>`min(${offeringAttributeValues.sortOrder})::int`,
        count: sql<number>`count(distinct ${offeringVariants.id})::int`,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .innerJoin(offeringVariantAttributeValues, eq(offeringVariantAttributeValues.variantId, offeringVariants.id))
      .innerJoin(offeringAttributes, eq(offeringAttributes.id, offeringVariantAttributeValues.attributeId))
      .innerJoin(offeringAttributeValues, eq(offeringAttributeValues.id, offeringVariantAttributeValues.valueId))
      .where(and(eq(catalogListings.catalogId, catalogId), CatalogStorefrontDomainRepository.onSale()))
      .groupBy(offeringAttributes.code, offeringAttributeValues.code)
      .orderBy(
        sql`min(${offeringAttributes.sortOrder})`,
        offeringAttributes.code,
        sql`min(${offeringAttributeValues.sortOrder})`,
        offeringAttributeValues.code,
      );
  }

  // A listing that is switched on, for a live variant of a live offering
  private static onSale(): SQL {
    return and(
      eq(catalogListings.isActive, true),
      eq(offeringVariants.isActive, true),
      eq(offeringVariants.isOfferingActive, true),
    ) as SQL;
  }

  // One selected group, matched against whichever junction its code lives in
  private static filterPredicate(selection: ListingFilterSelection): SQL {
    const values = sql.join(
      selection.values.map((value) => sql`${value}`),
      sql`, `,
    );

    return sql`(
      exists (
        select 1 from ${offeringVariantValues} ovv
          join ${offeringDimensions} d on d.id = ovv.dimension_id
          join ${offeringDimensionValues} dv on dv.id = ovv.value_id
        where ovv.variant_id = ${offeringVariants.id}
          and d.code = ${selection.code}
          and dv.code in (${values})
      )
      or exists (
        select 1 from ${offeringVariantAttributeValues} ova
          join ${offeringAttributes} a on a.id = ova.attribute_id
          join ${offeringAttributeValues} av on av.id = ova.value_id
        where ova.variant_id = ${offeringVariants.id}
          and a.code = ${selection.code}
          and av.code in (${values})
      )
    )`;
  }

  // AND across groups, OR within one
  private static filtersWhere(selections: ListingFilterSelection[]): SQL | undefined {
    const predicates = selections
      .filter((selection) => selection.values.length > 0)
      .map((selection) => CatalogStorefrontDomainRepository.filterPredicate(selection));
    return predicates.length ? (and(...predicates) as SQL) : undefined;
  }
}
