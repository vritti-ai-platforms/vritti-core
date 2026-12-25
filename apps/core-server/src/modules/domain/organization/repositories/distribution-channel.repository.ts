import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type DistributionChannel, distributionChannels, salesOrganizationChannels } from '@/db/schema';

export type DistributionChannelWithUse = DistributionChannel & { salesOrganizationCount: number };

@Injectable()
export class DistributionChannelDomainRepository extends PrimaryBaseRepository<typeof distributionChannels> {
  constructor(database: PrimaryDatabaseService) {
    super(database, distributionChannels);
  }

  // The channel with how many sales orgs sell through it, shared by every list read
  private selection() {
    return {
      id: distributionChannels.id,
      organizationId: distributionChannels.organizationId,
      name: distributionChannels.name,
      code: distributionChannels.code,
      isActive: distributionChannels.isActive,
      sortOrder: distributionChannels.sortOrder,
      createdAt: distributionChannels.createdAt,
      updatedAt: distributionChannels.updatedAt,
      salesOrganizationCount: this.db.$count(
        salesOrganizationChannels,
        eq(salesOrganizationChannels.distributionChannelId, distributionChannels.id),
      ),
    };
  }

  // Finds every channel of an organization with how many sales orgs sell through it, in display order
  async findByOrg(orgId: string): Promise<DistributionChannelWithUse[]> {
    return this.findAllWithSelect<DistributionChannelWithUse>({
      select: this.selection(),
      where: eq(distributionChannels.organizationId, orgId),
      orderBy: [asc(distributionChannels.sortOrder), asc(distributionChannels.name)],
    });
  }

  // Finds a channel with how many sales orgs sell through it
  async findDetailById(id: string): Promise<DistributionChannelWithUse | undefined> {
    return this.findById<DistributionChannelWithUse>(id, { select: this.selection() });
  }

  // Finds a channel of an organization by its code
  async findByOrgAndCode(orgId: string, code: string): Promise<DistributionChannel | undefined> {
    return this.model.findFirst({ where: { organizationId: orgId, code } });
  }

  // Finds channels by ids scoped to an organization
  async findByIds(orgId: string, ids: string[]): Promise<DistributionChannel[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(distributionChannels)
      .where(and(eq(distributionChannels.organizationId, orgId), inArray(distributionChannels.id, ids)));
  }

  // Returns channels as select options (label name, description code), optionally only those a sales org has switched on
  async findForSelectOptions(query: SelectOptionsQueryDto, salesOrganizationId?: string): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: distributionChannels.id } },
      label: { default: 'name', allowed: { name: distributionChannels.name } },
      description: { default: 'code', allowed: { code: distributionChannels.code } },
      searchKeys: ['name', 'code'],
      orderBy: {
        default: 'sortOrder',
        allowed: { sortOrder: [distributionChannels.sortOrder, distributionChannels.name] },
      },
      where: { isActive: true },
      conditions: salesOrganizationId
        ? [
            inArray(
              distributionChannels.id,
              this.db
                .select({ id: salesOrganizationChannels.distributionChannelId })
                .from(salesOrganizationChannels)
                .where(eq(salesOrganizationChannels.salesOrganizationId, salesOrganizationId)),
            ),
          ]
        : [],
    });
  }

  // Returns the next sort order for a new channel
  async nextSortOrder(orgId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number>`coalesce(max(${distributionChannels.sortOrder}), 0)::int` })
      .from(distributionChannels)
      .where(eq(distributionChannels.organizationId, orgId));
    return (row?.max ?? 0) + 1;
  }

  // Applies new sort orders to a batch of channels scoped to an organization
  async setSortOrders(orgId: string, entries: { id: string; sortOrder: number }[]): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        this.db
          .update(distributionChannels)
          .set({ sortOrder: entry.sortOrder, updatedAt: new Date() })
          .where(and(eq(distributionChannels.id, entry.id), eq(distributionChannels.organizationId, orgId))),
      ),
    );
  }
}
