import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { catalogListings, inventoryItemMrps, type NewCatalogListing, offerings, offeringVariants } from '@/db/schema';
import type { CatalogListingRow } from '../dto/entity/catalog-listing.dto';

const INSERT_CHUNK = 1000;

@Injectable()
export class CatalogListingsDomainRepository extends PrimaryBaseRepository<typeof catalogListings> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogListings);
  }

  // Adds listings in chunks, skipping any a catalog already holds; returns how many were added
  async addMany(rows: NewCatalogListing[]): Promise<number> {
    let added = 0;
    for (let start = 0; start < rows.length; start += INSERT_CHUNK) {
      const inserted = await this.db
        .insert(catalogListings)
        .values(rows.slice(start, start + INSERT_CHUNK))
        .onConflictDoNothing()
        .returning({ id: catalogListings.id });
      added += inserted.length;
    }
    return added;
  }

  async findDetailById(id: string): Promise<CatalogListingRow | undefined> {
    return this.findById<CatalogListingRow>(id, { select: this.selection(), joins: this.joins() });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: CatalogListingRow[]; count: number }> {
    return this.findAllAndCount<CatalogListingRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // The sellable variants to list: the given ones, those of a category, or every one
  async findListableVariantIds(filter: { variantIds?: string[]; categoryId?: string }): Promise<string[]> {
    const rows = await this.db
      .select({ id: offeringVariants.id })
      .from(offeringVariants)
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .where(
        and(
          eq(offeringVariants.isActive, true),
          eq(offeringVariants.isOfferingActive, true),
          filter.variantIds ? inArray(offeringVariants.id, filter.variantIds) : undefined,
          filter.categoryId ? eq(offerings.categoryId, filter.categoryId) : undefined,
        ),
      );
    return rows.map((row) => row.id);
  }

  // Whether an MRP exists in this organization, read here rather than through its own module
  async mrpExists(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: inventoryItemMrps.id })
      .from(inventoryItemMrps)
      .where(eq(inventoryItemMrps.id, id))
      .limit(1);
    return row !== undefined;
  }

  async removeMany(catalogId: string, ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const removed = await this.db
      .delete(catalogListings)
      .where(and(eq(catalogListings.catalogId, catalogId), inArray(catalogListings.id, ids)))
      .returning({ id: catalogListings.id });
    return removed.length;
  }

  private selection() {
    return {
      id: catalogListings.id,
      catalogId: catalogListings.catalogId,
      offeringVariantId: catalogListings.offeringVariantId,
      code: offeringVariants.code,
      offeringName: offerings.name,
      properties: offeringVariants.properties,
      inventoryItemMrpId: catalogListings.inventoryItemMrpId,
      mrpAmount: inventoryItemMrps.amount,
      mrpCurrencyCode: inventoryItemMrps.currencyCode,
      deliveringSiteId: catalogListings.deliveringSiteId,
      isActive: catalogListings.isActive,
      isVariantActive: offeringVariants.isActive,
      isOfferingActive: offeringVariants.isOfferingActive,
    };
  }

  // Both variant keys are NOT NULL, so inner-joining makes the code and offering name non-null; an MRP is optional
  private joins(): RepositoryJoin[] {
    return [
      { table: offeringVariants, on: eq(offeringVariants.id, catalogListings.offeringVariantId), type: 'inner' },
      { table: offerings, on: eq(offerings.id, offeringVariants.offeringId), type: 'inner' },
      { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, catalogListings.inventoryItemMrpId) },
    ];
  }
}
