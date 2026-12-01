import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, countDistinct, eq, getColumns, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type PurchasingOrganization,
  purchasingOrganizationSites,
  purchasingOrganizations,
  sites,
  userRoleAssignments,
} from '@/db/schema';

export type PurchasingOrganizationWithSiteCount = PurchasingOrganization & { siteCount: number };

@Injectable()
export class PurchasingOrganizationDomainRepository extends PrimaryBaseRepository<typeof purchasingOrganizations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchasingOrganizations);
  }

  // The purchasing organization with how many sites it serves, shared by every detail read
  private selection() {
    return {
      ...getColumns(purchasingOrganizations),
      siteCount: this.db.$count(
        purchasingOrganizationSites,
        eq(purchasingOrganizationSites.purchasingOrganizationId, purchasingOrganizations.id),
      ),
    };
  }

  // Finds a purchasing organization with its site count
  async findDetailById(id: string): Promise<PurchasingOrganizationWithSiteCount | undefined> {
    return this.findById<PurchasingOrganizationWithSiteCount>(id, { select: this.selection() });
  }

  // Returns purchasing organizations as select options (label name, description code) with the sites and legal
  // entities each one buys for; with ids only those
  async findForSelectOptions(query: SelectOptionsQueryDto, ids?: string[]): Promise<SelectQueryResult> {
    if (ids?.length === 0) return { options: [], hasMore: false, totalCount: 0 };
    const coverage = (column: typeof sites.id | typeof sites.legalEntityId) =>
      this.db
        .select({ value: countDistinct(column) })
        .from(purchasingOrganizationSites)
        .innerJoin(sites, eq(sites.id, purchasingOrganizationSites.siteId))
        .where(eq(purchasingOrganizationSites.purchasingOrganizationId, purchasingOrganizations.id));

    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: purchasingOrganizations.id } },
      label: { default: 'name', allowed: { name: purchasingOrganizations.name } },
      description: { default: 'code', allowed: { code: purchasingOrganizations.code } },
      additionals: {
        allowed: {
          siteCount: sql<number>`(${coverage(sites.id)})`.mapWith(Number),
          legalEntityCount: sql<number>`(${coverage(sites.legalEntityId)})`.mapWith(Number),
        },
      },
      searchKeys: ['name', 'code'],
      orderBy: {
        default: 'name',
        allowed: { name: purchasingOrganizations.name, code: purchasingOrganizations.code },
      },
      conditions: ids ? [inArray(purchasingOrganizations.id, ids)] : [],
    });
  }

  // Finds every purchasing organization of an organization with its site count, in display order
  async findByOrg(orgId: string): Promise<PurchasingOrganizationWithSiteCount[]> {
    return this.findAllWithSelect<PurchasingOrganizationWithSiteCount>({
      select: this.selection(),
      where: eq(purchasingOrganizations.organizationId, orgId),
      orderBy: [asc(purchasingOrganizations.sortOrder), asc(purchasingOrganizations.name)],
    });
  }

  // Finds a purchasing organization by organization and code
  async findByOrgAndCode(orgId: string, code: string): Promise<PurchasingOrganization | undefined> {
    return this.model.findFirst({ where: { organizationId: orgId, code } });
  }

  // Finds purchasing organizations by ids scoped to an organization
  async findByIds(orgId: string, ids: string[]): Promise<PurchasingOrganization[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(purchasingOrganizations)
      .where(and(eq(purchasingOrganizations.organizationId, orgId), inArray(purchasingOrganizations.id, ids)));
  }

  // Returns the next sort order for a new purchasing organization
  async nextSortOrder(orgId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number>`coalesce(max(${purchasingOrganizations.sortOrder}), 0)::int` })
      .from(purchasingOrganizations)
      .where(eq(purchasingOrganizations.organizationId, orgId));
    return (row?.max ?? 0) + 1;
  }

  // Applies new sort orders to a batch of purchasing organizations scoped to an organization
  async setSortOrders(orgId: string, entries: { id: string; sortOrder: number }[]): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        this.db
          .update(purchasingOrganizations)
          .set({ sortOrder: entry.sortOrder, updatedAt: new Date() })
          .where(and(eq(purchasingOrganizations.id, entry.id), eq(purchasingOrganizations.organizationId, orgId))),
      ),
    );
  }

  // Counts role assignments that target a purchasing organization
  async countRoleAssignments(id: string): Promise<number> {
    return this.db.$count(userRoleAssignments, eq(userRoleAssignments.purchasingOrganizationId, id));
  }
}
