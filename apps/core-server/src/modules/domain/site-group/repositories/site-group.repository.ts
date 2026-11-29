import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, count, eq, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type SiteGroup, siteGroups, sites } from '@/db/schema';

@Injectable()
export class SiteGroupDomainRepository extends PrimaryBaseRepository<typeof siteGroups> {
  constructor(database: PrimaryDatabaseService) {
    super(database, siteGroups);
  }

  // Returns site groups as select options with their site count and parent, excluding a node and its descendant
  // subtree entirely in SQL
  async findForSelectOptions(query: SelectOptionsQueryDto, excludeId?: string): Promise<SelectQueryResult> {
    const conditions: SQL[] = [];

    if (excludeId) {
      conditions.push(sql`${siteGroups.id} not in (
        with recursive subtree as (
          select id, parent_id from ${siteGroups} where id = ${excludeId}
          union all
          select child.id, child.parent_id
          from ${siteGroups} child
          inner join subtree parent on child.parent_id = parent.id
        )
        select id from subtree
      )`);
    }

    const parentGroups = alias(siteGroups, 'parent_groups');
    const siteCount = this.db.select({ value: count() }).from(sites).where(eq(sites.groupId, siteGroups.id));

    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: siteGroups.id } },
      label: { default: 'name', allowed: { name: siteGroups.name } },
      description: { default: 'code', allowed: { code: siteGroups.code } },
      additionals: {
        allowed: {
          siteCount: sql<number>`(${siteCount})`.mapWith(Number),
          parentName: {
            value: parentGroups.name,
            join: { table: parentGroups, on: eq(parentGroups.id, siteGroups.parentId) },
          },
        },
      },
      searchKeys: ['name', 'code'],
      orderBy: { default: 'name', allowed: { name: siteGroups.name, code: siteGroups.code } },
      conditions,
    });
  }

  // Finds all site groups for an organization
  async findByOrg(orgId: string): Promise<SiteGroup[]> {
    return this.model.findMany({
      where: { organizationId: orgId },
      orderBy: { name: 'asc' },
    });
  }

  // Finds a site group by organization and code
  async findByOrgAndCode(orgId: string, code: string): Promise<SiteGroup | undefined> {
    return this.model.findFirst({
      where: { organizationId: orgId, code },
    });
  }

  // Finds site groups by ids scoped to an organization
  async findByIds(orgId: string, ids: string[]): Promise<SiteGroup[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(siteGroups)
      .where(and(eq(siteGroups.organizationId, orgId), inArray(siteGroups.id, ids)));
  }

  // Returns a parent's sibling site groups, ordered
  async siblingsOrdered(orgId: string, parentId: string | null): Promise<SiteGroup[]> {
    return this.db
      .select()
      .from(siteGroups)
      .where(and(eq(siteGroups.organizationId, orgId), sql`${siteGroups.parentId} is not distinct from ${parentId}`))
      .orderBy(asc(siteGroups.sortOrder), asc(siteGroups.name));
  }

  // Returns the next sort order for a new sibling
  async nextSortOrder(orgId: string, parentId: string | null): Promise<number> {
    const result = await this.db
      .select({ max: sql<number>`coalesce(max(${siteGroups.sortOrder}), 0)::int` })
      .from(siteGroups)
      .where(and(eq(siteGroups.organizationId, orgId), sql`${siteGroups.parentId} is not distinct from ${parentId}`));
    return (result[0]?.max ?? 0) + 1;
  }

  // Applies new sort orders to a batch of site groups scoped to an organization
  async setSortOrders(orgId: string, entries: { id: string; sortOrder: number }[]): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        this.db
          .update(siteGroups)
          .set({ sortOrder: entry.sortOrder, updatedAt: new Date() })
          .where(and(eq(siteGroups.id, entry.id), eq(siteGroups.organizationId, orgId))),
      ),
    );
  }

  // Counts child groups of a site group
  async countChildren(parentId: string): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(siteGroups)
      .where(eq(siteGroups.parentId, parentId));
    return (result[0] as { count: number }).count;
  }

  // Counts sites that are members of a site group
  async countMemberSites(groupId: string): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(sites)
      .where(eq(sites.groupId, groupId));
    return (result[0] as { count: number }).count;
  }

  // Returns the ids of every site under a group, including sites in its descendant groups
  async findMemberSiteIds(groupId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: sites.id })
      .from(sites)
      .where(
        sql`${sites.groupId} in (
        with recursive subtree as (
          select id, parent_id from ${siteGroups} where id = ${groupId}
          union all
          select child.id, child.parent_id
          from ${siteGroups} child
          inner join subtree parent on child.parent_id = parent.id
        )
        select id from subtree
      )`,
      );
    return rows.map((row) => row.id);
  }
}
