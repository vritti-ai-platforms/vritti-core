import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, notInArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type LegalEntity,
  legalEntities,
  type Site,
  type SiteGroup,
  type SiteType,
  siteGroups,
  sites,
} from '@/db/schema';
import type { AppSiteRow } from '../dto/entity/app-site.dto';
import { SITE_TYPE_LABELS } from '../site-type-labels';

export type SiteAccessKeys = Pick<Site, 'id' | 'type' | 'groupId' | 'legalEntityId'>;

export type SiteWithLegalEntity = Site & { currencyCode: string; countryCode: string; fiscalYearStartMonth: number };

export type SiteGroupParent = Pick<SiteGroup, 'id' | 'parentId'>;

export interface SiteIdScope {
  siteIds?: string[];
  excludeSiteIds?: string[];
}

@Injectable()
export class SiteDomainRepository extends PrimaryBaseRepository<typeof sites> {
  constructor(database: PrimaryDatabaseService) {
    super(database, sites);
  }

  // Finds all sites for an organization ordered by sort order
  async findByOrg(orgId: string): Promise<Site[]> {
    return this.model.findMany({
      where: { organizationId: orgId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  // Returns a legal entity's active sites as select options with their type, kept to the scope's sites and without its
  // excluded ones
  async findForSelectOptions(
    legalEntityId: string | null,
    query: SelectOptionsQueryDto,
    scope: SiteIdScope = {},
  ): Promise<SelectQueryResult> {
    if (scope.siteIds?.length === 0 || (!legalEntityId && !scope.siteIds)) {
      return { options: [], hasMore: false, totalCount: 0 };
    }

    const conditions: SQL[] = [];
    if (scope.siteIds) conditions.push(inArray(sites.id, scope.siteIds));
    if (scope.excludeSiteIds?.length) conditions.push(notInArray(sites.id, scope.excludeSiteIds));

    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: sites.id } },
      label: { default: 'name', allowed: { name: sites.name } },
      description: { default: 'code', allowed: { code: sites.code } },
      searchKeys: ['name', 'code'],
      where: legalEntityId ? { legalEntityId, isActive: true } : { isActive: true },
      orderBy: {
        default: 'order',
        allowed: { order: [sites.sortOrder, sites.name], name: sites.name, code: sites.code },
      },
      additionals: { allowed: { type: sites.type } },
      conditions,
    });
  }

  // A legal entity's sites for a data table, kept to the scope's sites, in the legal entity's order unless sorted
  async findForTable(
    orgId: string,
    legalEntityId: string,
    scope: SiteIdScope,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: Site[]; count: number }> {
    if (scope.siteIds?.length === 0) return { result: [], count: 0 };
    return this.findAllAndCount({
      where: and(
        eq(sites.organizationId, orgId),
        eq(sites.legalEntityId, legalEntityId),
        scope.siteIds ? inArray(sites.id, scope.siteIds) : undefined,
        scope.excludeSiteIds?.length ? notInArray(sites.id, scope.excludeSiteIds) : undefined,
        options.where,
      ),
      orderBy: options.orderBy.length > 0 ? options.orderBy : [asc(sites.sortOrder), asc(sites.name)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // The sites an organization can sell from, each carrying its legal entity's currency.
  async findForAppByOrg(orgId: string, types?: SiteType[]): Promise<AppSiteRow[]> {
    const conditions: SQL[] = [
      eq(sites.organizationId, orgId),
      eq(sites.isActive, true),
      eq(legalEntities.isActive, true),
    ];
    // Absent means every type.
    if (types?.length) conditions.push(inArray(sites.type, types));

    return (
      this.db
        .select({
          id: sites.id,
          code: sites.code,
          name: sites.name,
          type: sites.type,
          timezone: sites.timezone,
          legalEntityId: sites.legalEntityId,
          currencyCode: legalEntities.currencyCode,
          sortOrder: sites.sortOrder,
          address: sites.address,
        })
        .from(sites)
        .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
        .where(and(...conditions))
        // Staff drag these into the order they want them shown; name breaks a tie.
        .orderBy(asc(sites.sortOrder), asc(sites.name))
    );
  }

  // An organization's active sites as select options with their type, legal entity and group, optionally narrowed to
  // one legal entity and some site types, and without the excluded ones.
  async findForOrgSelectOptions(
    orgId: string,
    query: SelectOptionsQueryDto & { legalEntityId?: string; types?: SiteType[] },
    scope: Pick<SiteIdScope, 'excludeSiteIds'> = {},
  ): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: sites.id } },
      label: { default: 'name', allowed: { name: sites.name } },
      description: { default: 'code', allowed: { code: sites.code } },
      searchKeys: ['name', 'code'],
      where: {
        organizationId: orgId,
        isActive: true,
        ...(query.legalEntityId ? { legalEntityId: query.legalEntityId } : {}),
      },
      orderBy: {
        default: 'order',
        allowed: { order: [sites.sortOrder, sites.name], name: sites.name, code: sites.code },
      },
      additionals: {
        allowed: {
          legalEntityId: sites.legalEntityId,
          type: sites.type,
          legalEntityName: {
            value: legalEntities.name,
            join: { table: legalEntities, on: eq(legalEntities.id, sites.legalEntityId) },
          },
          groupName: { value: siteGroups.name, join: { table: siteGroups, on: eq(siteGroups.id, sites.groupId) } },
        },
      },
      conditions: [
        ...(scope.excludeSiteIds?.length ? [notInArray(sites.id, scope.excludeSiteIds)] : []),
        ...(query.types?.length ? [inArray(sites.type, query.types)] : []),
      ],
    });
  }

  // The given sites of an organization as select options, described by their type
  async findForAccessSelectOptions(
    orgId: string,
    siteIds: string[],
    query: SelectOptionsQueryDto,
  ): Promise<SelectQueryResult> {
    if (siteIds.length === 0) return { options: [], hasMore: false, totalCount: 0 };

    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: sites.id } },
      label: { default: 'name', allowed: { name: sites.name } },
      description: { default: 'type', allowed: { type: sites.type } },
      searchKeys: ['name', 'code'],
      where: { organizationId: orgId },
      orderBy: {
        default: 'order',
        allowed: { order: [sites.sortOrder, sites.name], name: sites.name, code: sites.code },
      },
      conditions: [inArray(sites.id, siteIds)],
    });
  }

  // The site types this organization's active sites have, as select options labelled for an operator
  async findTypesForSelect(orgId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    const labelCases = Object.entries(SITE_TYPE_LABELS).map(([type, label]) => sql`when ${type} then ${label}`);

    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'type', allowed: { type: sites.type } },
      label: {
        default: 'label',
        allowed: {
          label: sql<string>`case ${sites.type} ${sql.join(labelCases, sql` `)} else ${sites.type}::text end`,
        },
      },
      distinct: true,
      where: { organizationId: orgId, isActive: true },
      orderBy: { default: 'type', allowed: { type: sites.type } },
    });
  }

  // The fields role access is resolved from, for each of an organization's sites
  async findAccessKeysByOrg(orgId: string): Promise<SiteAccessKeys[]> {
    return this.db
      .select({ id: sites.id, type: sites.type, groupId: sites.groupId, legalEntityId: sites.legalEntityId })
      .from(sites)
      .where(eq(sites.organizationId, orgId));
  }

  // Finds sites by ids scoped to an organization
  async findByIds(orgId: string, ids: string[]): Promise<Site[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(sites)
      .where(and(eq(sites.organizationId, orgId), inArray(sites.id, ids)));
  }

  // Finds sites by ids scoped to an organization, each with its legal entity's currency, country and fiscal year start
  async findWithLegalEntityByIds(orgId: string, ids: string[]): Promise<SiteWithLegalEntity[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({
        ...getColumns(sites),
        currencyCode: legalEntities.currencyCode,
        countryCode: legalEntities.country,
        fiscalYearStartMonth: legalEntities.fiscalYearStart,
      })
      .from(sites)
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(and(eq(sites.organizationId, orgId), inArray(sites.id, ids)));
  }

  // Applies new sort orders to a batch of sites
  async setSortOrders(entries: { id: string; sortOrder: number }[]): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        this.db.update(sites).set({ sortOrder: entry.sortOrder, updatedAt: new Date() }).where(eq(sites.id, entry.id)),
      ),
    );
  }

  // Returns a legal entity's sibling sites, ordered
  async siblingsOrdered(orgId: string, legalEntityId: string): Promise<Site[]> {
    return this.db
      .select()
      .from(sites)
      .where(and(eq(sites.organizationId, orgId), eq(sites.legalEntityId, legalEntityId)))
      .orderBy(asc(sites.sortOrder), asc(sites.name));
  }

  // Returns the next sort order for a new site
  async nextSortOrder(orgId: string, legalEntityId: string): Promise<number> {
    const result = await this.db
      .select({ max: sql<number>`coalesce(max(${sites.sortOrder}), 0)::int` })
      .from(sites)
      .where(and(eq(sites.organizationId, orgId), eq(sites.legalEntityId, legalEntityId)));
    return (result[0]?.max ?? 0) + 1;
  }

  // Finds a site by its organization-unique code for uniqueness checks
  async findByOrgAndCode(orgId: string, code: string): Promise<Site | undefined> {
    return this.model.findFirst({
      where: { organizationId: orgId, code },
    });
  }

  // Finds a site group by ID for membership validation
  async findSiteGroupById(id: string): Promise<SiteGroup | undefined> {
    const rows = await this.db.select().from(siteGroups).where(eq(siteGroups.id, id)).limit(1);
    return rows[0];
  }

  // Finds all site groups for an organization for session-structure resolution
  async findGroupsByOrg(orgId: string): Promise<SiteGroup[]> {
    return this.db.select().from(siteGroups).where(eq(siteGroups.organizationId, orgId));
  }

  // Each of an organization's site groups with its parent, for walking group chains
  async findGroupParentsByOrg(orgId: string): Promise<SiteGroupParent[]> {
    return this.db
      .select({ id: siteGroups.id, parentId: siteGroups.parentId })
      .from(siteGroups)
      .where(eq(siteGroups.organizationId, orgId));
  }

  // Finds all legal entities for an organization for session-structure resolution
  async findLegalEntitiesByOrg(orgId: string): Promise<LegalEntity[]> {
    return this.db.select().from(legalEntities).where(eq(legalEntities.organizationId, orgId));
  }

  // Resolves a site group's chain of ancestors
  async findGroupChainIds(groupId: string): Promise<string[]> {
    const chain: string[] = [];
    let cursor: string | null = groupId;
    let guard = 0;
    while (cursor && guard < 100) {
      chain.push(cursor);
      const rows: { parentId: string | null }[] = await this.db
        .select({ parentId: siteGroups.parentId })
        .from(siteGroups)
        .where(eq(siteGroups.id, cursor))
        .limit(1);
      cursor = rows[0]?.parentId ?? null;
      guard += 1;
    }
    return chain;
  }

  // Finds a legal entity by ID for link validation
  async findLegalEntityById(id: string): Promise<LegalEntity | undefined> {
    const rows = await this.db.select().from(legalEntities).where(eq(legalEntities.id, id)).limit(1);
    return rows[0];
  }

  // Sites trading under a registration.
  async countByRegistration(registrationId: string): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(sites)
      .where(eq(sites.registrationId, registrationId));
    return rows[0]?.count ?? 0;
  }

  // Resolves a site's workspace context
  async findWorkspaceContextById(
    siteId: string,
  ): Promise<{ timezone: string; legalEntityId: string; currencyCode: string } | undefined> {
    const rows = await this.db
      .select({
        timezone: sites.timezone,
        legalEntityId: sites.legalEntityId,
        currencyCode: legalEntities.currencyCode,
      })
      .from(sites)
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(eq(sites.id, siteId))
      .limit(1);
    return rows[0];
  }
}
