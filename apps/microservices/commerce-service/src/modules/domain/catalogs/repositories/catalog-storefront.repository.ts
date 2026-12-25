import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import {
  catalogListings,
  offeringProperties,
  offerings,
  offeringVariants,
  properties,
  propertyValues,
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
        dimensionCode: properties.code,
        dimensionName: properties.name,
        dimensionSortOrder: offeringProperties.sortOrder,
        valueCode: propertyValues.code,
        valueName: propertyValues.value,
        valueSortOrder: CatalogStorefrontDomainRepository.valuePosition(),
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .innerJoin(
        offeringProperties,
        and(eq(offeringProperties.offeringId, offeringVariants.offeringId), eq(offeringProperties.isVariant, true)),
      )
      .innerJoin(properties, eq(properties.id, offeringProperties.propertyId))
      .innerJoin(
        propertyValues,
        and(
          eq(propertyValues.propertyId, properties.id),
          CatalogStorefrontDomainRepository.showsValue(offeringVariants.dimensions),
        ),
      )
      .where(
        and(
          eq(catalogListings.catalogId, catalogId),
          CatalogStorefrontDomainRepository.onSale(),
          eq(offeringVariants.offeringId, offeringId),
        ),
      )
      .orderBy(asc(offeringProperties.sortOrder), CatalogStorefrontDomainRepository.valuePosition());
  }

  // The variant option groups present on the listings a catalog offers, with a count per value
  findListingDimensions(catalogId: string): Promise<ListingFilterRow[]> {
    return this.findListingFacets(catalogId, offeringVariants.dimensions);
  }

  // The describing property groups, same shape and same grouping rule
  findListingAttributes(catalogId: string): Promise<ListingFilterRow[]> {
    return this.findListingFacets(catalogId, offeringVariants.attributes);
  }

  // The groups one cached facet column shows on the listings a catalog offers, each value with how many variants show it
  private findListingFacets(catalogId: string, facets: AnyPgColumn): Promise<ListingFilterRow[]> {
    return this.db
      .select({
        code: properties.code,
        name: properties.name,
        sortOrder: properties.sortOrder,
        valueCode: propertyValues.code,
        valueName: propertyValues.value,
        valueSortOrder: CatalogStorefrontDomainRepository.valuePosition(),
        count: sql<number>`count(distinct ${offeringVariants.id})::int`,
      })
      .from(catalogListings)
      .innerJoin(offeringVariants, eq(offeringVariants.id, catalogListings.offeringVariantId))
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .innerJoin(properties, sql`${facets} @> jsonb_build_array(jsonb_build_object('code', ${properties.code}))`)
      .innerJoin(
        propertyValues,
        and(eq(propertyValues.propertyId, properties.id), CatalogStorefrontDomainRepository.showsValue(facets)),
      )
      .where(and(eq(catalogListings.catalogId, catalogId), CatalogStorefrontDomainRepository.onSale()))
      .groupBy(properties.id, propertyValues.id)
      .orderBy(
        asc(properties.sortOrder),
        asc(properties.code),
        CatalogStorefrontDomainRepository.valuePosition(),
        asc(propertyValues.code),
      );
  }

  // Whether a cached facet column shows the joined property with the joined value
  private static showsValue(facets: AnyPgColumn): SQL {
    return sql`${facets} @> jsonb_build_array(jsonb_build_object(
      'code', ${properties.code},
      'values', jsonb_build_array(jsonb_build_object('code', ${propertyValues.code}))
    ))`;
  }

  // A value's position among its property's values: the list order, then smallest number or earliest date first
  private static valuePosition(): SQL<number> {
    return sql<number>`(dense_rank() over (
      partition by ${properties.id}
      order by ${propertyValues.sortOrder}, ${propertyValues.baseNumberValue}, ${propertyValues.dateValue}, ${propertyValues.value}
    ))::int`;
  }

  // A listing that is switched on, for a live variant of a live offering
  private static onSale(): SQL {
    return and(
      eq(catalogListings.isActive, true),
      eq(offeringVariants.isActive, true),
      eq(offeringVariants.isOfferingActive, true),
    ) as SQL;
  }

  // One selected group, matched against whichever cached facet column shows its code
  private static filterPredicate(selection: ListingFilterSelection): SQL {
    const shown = selection.values.map((value) => {
      const facet = sql`jsonb_build_array(jsonb_build_object(
        'code', ${selection.code}::text,
        'values', jsonb_build_array(jsonb_build_object('code', ${value}::text))
      ))`;
      return sql`(${offeringVariants.dimensions} @> ${facet} or ${offeringVariants.attributes} @> ${facet})`;
    });
    return sql`(${sql.join(shown, sql` or `)})`;
  }

  // AND across groups, OR within one
  private static filtersWhere(selections: ListingFilterSelection[]): SQL | undefined {
    const predicates = selections
      .filter((selection) => selection.values.length > 0)
      .map((selection) => CatalogStorefrontDomainRepository.filterPredicate(selection));
    return predicates.length ? (and(...predicates) as SQL) : undefined;
  }
}
