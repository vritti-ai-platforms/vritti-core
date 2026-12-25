import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type Division, divisions, salesOrganizationDivisions } from '@/db/schema';

export type DivisionWithUse = Division & { salesOrganizationCount: number };

@Injectable()
export class DivisionDomainRepository extends PrimaryBaseRepository<typeof divisions> {
  constructor(database: PrimaryDatabaseService) {
    super(database, divisions);
  }

  // The division with how many sales orgs sell it, shared by every list read
  private selection() {
    return {
      id: divisions.id,
      organizationId: divisions.organizationId,
      name: divisions.name,
      code: divisions.code,
      isActive: divisions.isActive,
      sortOrder: divisions.sortOrder,
      createdAt: divisions.createdAt,
      updatedAt: divisions.updatedAt,
      salesOrganizationCount: this.db.$count(
        salesOrganizationDivisions,
        eq(salesOrganizationDivisions.divisionId, divisions.id),
      ),
    };
  }

  // Finds every division of an organization with how many sales orgs sell it, in display order
  async findByOrg(orgId: string): Promise<DivisionWithUse[]> {
    return this.findAllWithSelect<DivisionWithUse>({
      select: this.selection(),
      where: eq(divisions.organizationId, orgId),
      orderBy: [asc(divisions.sortOrder), asc(divisions.name)],
    });
  }

  // Finds a division with how many sales orgs sell it
  async findDetailById(id: string): Promise<DivisionWithUse | undefined> {
    return this.findById<DivisionWithUse>(id, { select: this.selection() });
  }

  // Finds a division of an organization by its code
  async findByOrgAndCode(orgId: string, code: string): Promise<Division | undefined> {
    return this.model.findFirst({ where: { organizationId: orgId, code } });
  }

  // Finds divisions by ids scoped to an organization
  async findByIds(orgId: string, ids: string[]): Promise<Division[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(divisions)
      .where(and(eq(divisions.organizationId, orgId), inArray(divisions.id, ids)));
  }

  // Returns divisions as select options (label name, description code), optionally only those a sales org has switched on
  async findForSelectOptions(query: SelectOptionsQueryDto, salesOrganizationId?: string): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: divisions.id } },
      label: { default: 'name', allowed: { name: divisions.name } },
      description: { default: 'code', allowed: { code: divisions.code } },
      searchKeys: ['name', 'code'],
      orderBy: { default: 'sortOrder', allowed: { sortOrder: [divisions.sortOrder, divisions.name] } },
      where: { isActive: true },
      conditions: salesOrganizationId
        ? [
            inArray(
              divisions.id,
              this.db
                .select({ id: salesOrganizationDivisions.divisionId })
                .from(salesOrganizationDivisions)
                .where(eq(salesOrganizationDivisions.salesOrganizationId, salesOrganizationId)),
            ),
          ]
        : [],
    });
  }

  // Returns the next sort order for a new division
  async nextSortOrder(orgId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number>`coalesce(max(${divisions.sortOrder}), 0)::int` })
      .from(divisions)
      .where(eq(divisions.organizationId, orgId));
    return (row?.max ?? 0) + 1;
  }

  // Applies new sort orders to a batch of divisions scoped to an organization
  async setSortOrders(orgId: string, entries: { id: string; sortOrder: number }[]): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        this.db
          .update(divisions)
          .set({ sortOrder: entry.sortOrder, updatedAt: new Date() })
          .where(and(eq(divisions.id, entry.id), eq(divisions.organizationId, orgId))),
      ),
    );
  }
}
