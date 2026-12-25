import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  legalEntities,
  type SalesOrganization,
  salesAreas,
  salesOrganizationChannelSites,
  salesOrganizations,
  sites,
  userRoleAssignments,
} from '@/db/schema';

export type SalesOrganizationDetail = SalesOrganization & {
  legalEntityName: string;
  salesAreaCount: number;
  deliveringSiteCount: number;
  internalSupplySiteCount: number;
};

@Injectable()
export class SalesOrganizationDomainRepository extends PrimaryBaseRepository<typeof salesOrganizations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesOrganizations);
  }

  // The sales organization with its legal entity's name, how many sales areas it has, how many sites may ship for it
  // and how many sites supply other sites through its sales areas, shared by every detail read
  private selection() {
    const ownAreas = this.db
      .select({ id: salesAreas.id })
      .from(salesAreas)
      .where(eq(salesAreas.salesOrganizationId, salesOrganizations.id));
    const ownDeliveringSites = this.db
      .select({ siteId: salesOrganizationChannelSites.siteId })
      .from(salesOrganizationChannelSites)
      .where(eq(salesOrganizationChannelSites.salesOrganizationId, salesOrganizations.id));
    return {
      ...getColumns(salesOrganizations),
      legalEntityName: legalEntities.name,
      salesAreaCount: this.db.$count(salesAreas, eq(salesAreas.salesOrganizationId, salesOrganizations.id)),
      deliveringSiteCount: this.db.$count(sites, inArray(sites.id, ownDeliveringSites)),
      internalSupplySiteCount: this.db.$count(sites, inArray(sites.internalSupplySalesAreaId, ownAreas)),
    };
  }

  // Finds a sales organization with its legal entity's name and counts
  async findDetailById(id: string): Promise<SalesOrganizationDetail | undefined> {
    const [row] = await this.db
      .select(this.selection())
      .from(salesOrganizations)
      .innerJoin(legalEntities, eq(legalEntities.id, salesOrganizations.legalEntityId))
      .where(eq(salesOrganizations.id, id))
      .limit(1);
    return row;
  }

  // Finds every sales organization of an organization with its legal entity's name and counts, in display order
  async findByOrg(orgId: string): Promise<SalesOrganizationDetail[]> {
    return this.db
      .select(this.selection())
      .from(salesOrganizations)
      .innerJoin(legalEntities, eq(legalEntities.id, salesOrganizations.legalEntityId))
      .where(eq(salesOrganizations.organizationId, orgId))
      .orderBy(asc(salesOrganizations.sortOrder), asc(salesOrganizations.name));
  }

  // Returns sales organizations as select options (label name, description code), optionally of one legal entity
  async findForSelectOptions(query: SelectOptionsQueryDto, legalEntityId?: string): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: salesOrganizations.id } },
      label: { default: 'name', allowed: { name: salesOrganizations.name } },
      description: { default: 'code', allowed: { code: salesOrganizations.code } },
      groupId: {
        default: null,
        allowed: {
          legalEntityId: {
            value: salesOrganizations.legalEntityId,
            groups: { table: legalEntities, id: legalEntities.id, label: legalEntities.name },
          },
        },
      },
      searchKeys: ['name', 'code'],
      orderBy: {
        default: 'name',
        allowed: { name: salesOrganizations.name, code: salesOrganizations.code },
      },
      conditions: legalEntityId ? [eq(salesOrganizations.legalEntityId, legalEntityId)] : [],
    });
  }

  // Finds a sales organization's legal entity and that entity's currency, for its workspace context
  async findWorkspaceContext(id: string): Promise<{ legalEntityId: string; leCurrencyCode: string } | undefined> {
    const [row] = await this.db
      .select({ legalEntityId: salesOrganizations.legalEntityId, leCurrencyCode: legalEntities.currencyCode })
      .from(salesOrganizations)
      .innerJoin(legalEntities, eq(legalEntities.id, salesOrganizations.legalEntityId))
      .where(eq(salesOrganizations.id, id))
      .limit(1);
    return row;
  }

  // Finds a sales organization by organization and code
  async findByOrgAndCode(orgId: string, code: string): Promise<SalesOrganization | undefined> {
    return this.model.findFirst({ where: { organizationId: orgId, code } });
  }

  // Finds sales organizations by ids scoped to an organization
  async findByIds(orgId: string, ids: string[]): Promise<SalesOrganization[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(salesOrganizations)
      .where(and(eq(salesOrganizations.organizationId, orgId), inArray(salesOrganizations.id, ids)));
  }

  // Finds a legal entity of the organization, for checking a sales organization may belong to it
  async findLegalEntityInOrg(orgId: string, legalEntityId: string): Promise<{ id: string; name: string } | undefined> {
    const [row] = await this.db
      .select({ id: legalEntities.id, name: legalEntities.name })
      .from(legalEntities)
      .where(and(eq(legalEntities.id, legalEntityId), eq(legalEntities.organizationId, orgId)))
      .limit(1);
    return row;
  }

  // Returns the next sort order for a new sales organization
  async nextSortOrder(orgId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number>`coalesce(max(${salesOrganizations.sortOrder}), 0)::int` })
      .from(salesOrganizations)
      .where(eq(salesOrganizations.organizationId, orgId));
    return (row?.max ?? 0) + 1;
  }

  // Applies new sort orders to a batch of sales organizations scoped to an organization
  async setSortOrders(orgId: string, entries: { id: string; sortOrder: number }[]): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        this.db
          .update(salesOrganizations)
          .set({ sortOrder: entry.sortOrder, updatedAt: new Date() })
          .where(and(eq(salesOrganizations.id, entry.id), eq(salesOrganizations.organizationId, orgId))),
      ),
    );
  }

  // Counts role assignments that target a sales organization
  async countRoleAssignments(id: string): Promise<number> {
    return this.db.$count(userRoleAssignments, eq(userRoleAssignments.salesOrganizationId, id));
  }
}
