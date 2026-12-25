import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type Catalog, catalogListings, catalogs, pricingSchemes } from '@/db/schema';

export type CatalogRow = Catalog & { pricingSchemeName: string; listingCount: number };

@Injectable()
export class CatalogsDomainRepository extends PrimaryBaseRepository<typeof catalogs> {
  constructor(database: PrimaryDatabaseService) {
    super(database, catalogs);
  }

  async findDetailById(id: string): Promise<CatalogRow | undefined> {
    return this.findById<CatalogRow>(id, { select: this.selection(), joins: this.joins() });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: CatalogRow[]; count: number }> {
    return this.findAllAndCount<CatalogRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // The catalog a sales organization sells from through one channel, when it has one
  async findBySalesOrgChannel(
    salesOrganizationId: string,
    distributionChannelId: string,
  ): Promise<Catalog | undefined> {
    return this.model.findFirst({ where: { salesOrganizationId, distributionChannelId } });
  }

  // Whether another catalog of the sales organization already holds a name
  async isNameTaken(salesOrganizationId: string, name: string, excludeId?: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: catalogs.id })
      .from(catalogs)
      .where(
        and(
          eq(catalogs.salesOrganizationId, salesOrganizationId),
          sql`lower(${catalogs.name}) = lower(${name})`,
          excludeId ? ne(catalogs.id, excludeId) : undefined,
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  // Whether an active pricing scheme of this organization exists, read here rather than through its own module
  async isPricingSchemeUsable(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: pricingSchemes.id })
      .from(pricingSchemes)
      .where(and(eq(pricingSchemes.id, id), eq(pricingSchemes.isActive, true)))
      .limit(1);
    return row !== undefined;
  }

  private selection() {
    return {
      ...getColumns(catalogs),
      pricingSchemeName: pricingSchemes.name,
      listingCount: this.db.$count(catalogListings, eq(catalogListings.catalogId, catalogs.id)),
    };
  }

  private joins() {
    return [{ table: pricingSchemes, on: eq(pricingSchemes.id, catalogs.pricingSchemeId), type: 'inner' as const }];
  }
}
