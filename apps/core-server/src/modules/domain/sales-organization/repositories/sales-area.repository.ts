import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { distributionChannels, divisions, type SalesArea, salesAreas, salesOrganizations, sites } from '@/db/schema';

export type SalesAreaDetail = SalesArea & {
  salesOrganizationName: string;
  channelName: string;
  divisionName: string;
  internalSupplySiteCount: number;
};

@Injectable()
export class SalesAreaDomainRepository extends PrimaryBaseRepository<typeof salesAreas> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesAreas);
  }

  // The sales area with its sales org, channel and division names and how many sites supply other sites through it, shared by every read
  private detailQuery() {
    return this.db
      .select({
        ...getColumns(salesAreas),
        salesOrganizationName: salesOrganizations.name,
        channelName: distributionChannels.name,
        divisionName: divisions.name,
        internalSupplySiteCount: this.db.$count(sites, eq(sites.internalSupplySalesAreaId, salesAreas.id)),
      })
      .from(salesAreas)
      .innerJoin(salesOrganizations, eq(salesOrganizations.id, salesAreas.salesOrganizationId))
      .innerJoin(distributionChannels, eq(distributionChannels.id, salesAreas.distributionChannelId))
      .innerJoin(divisions, eq(divisions.id, salesAreas.divisionId))
      .$dynamic();
  }

  // The display order: the sales org's, then the channel's, then the division's
  private displayOrder() {
    return [
      asc(salesOrganizations.sortOrder),
      asc(salesOrganizations.name),
      asc(distributionChannels.sortOrder),
      asc(distributionChannels.name),
      asc(divisions.sortOrder),
      asc(divisions.name),
    ];
  }

  // Finds a sales area with its names and internal supply site count
  async findDetailById(id: string): Promise<SalesAreaDetail | undefined> {
    const [row] = await this.detailQuery().where(eq(salesAreas.id, id)).limit(1);
    return row;
  }

  // Finds a sales organization's sales areas, in display order
  async findBySalesOrg(salesOrganizationId: string): Promise<SalesAreaDetail[]> {
    return this.detailQuery()
      .where(eq(salesAreas.salesOrganizationId, salesOrganizationId))
      .orderBy(...this.displayOrder());
  }

  // Finds every sales area of an organization, in display order
  async findByOrg(orgId: string): Promise<SalesAreaDetail[]> {
    return this.detailQuery()
      .where(eq(salesAreas.organizationId, orgId))
      .orderBy(...this.displayOrder());
  }

  // Finds a sales organization's sales area of a channel and division
  async findByCombination(
    salesOrganizationId: string,
    distributionChannelId: string,
    divisionId: string,
  ): Promise<SalesArea | undefined> {
    return this.model.findFirst({ where: { salesOrganizationId, distributionChannelId, divisionId } });
  }

  // Returns active sales areas as select options labelled "sales org · channel · division", optionally of one legal
  // entity — a site's internal supply sales area is one of its own legal entity's
  async findForSelectOptions(query: SelectOptionsQueryDto, legalEntityId?: string): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: salesAreas.id } },
      label: {
        default: 'name',
        allowed: {
          name: sql<string>`${salesOrganizations.name} || ' · ' || ${distributionChannels.name} || ' · ' || ${divisions.name}`,
        },
      },
      joins: [
        { table: salesOrganizations, on: eq(salesOrganizations.id, salesAreas.salesOrganizationId), type: 'inner' },
        {
          table: distributionChannels,
          on: eq(distributionChannels.id, salesAreas.distributionChannelId),
          type: 'inner',
        },
        { table: divisions, on: eq(divisions.id, salesAreas.divisionId), type: 'inner' },
      ],
      searchKeys: ['name'],
      orderBy: {
        default: 'order',
        allowed: {
          order: [
            salesOrganizations.sortOrder,
            salesOrganizations.name,
            distributionChannels.sortOrder,
            divisions.sortOrder,
          ],
        },
      },
      where: { isActive: true },
      conditions: legalEntityId ? [eq(salesAreas.legalEntityId, legalEntityId)] : [],
    });
  }

  // Returns the sales organizations an organization's sites supply its other sites through
  async findSupplyingSalesOrgIds(orgId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ salesOrganizationId: salesAreas.salesOrganizationId })
      .from(sites)
      .innerJoin(salesAreas, eq(salesAreas.id, sites.internalSupplySalesAreaId))
      .where(eq(sites.organizationId, orgId))
      .orderBy(asc(salesAreas.salesOrganizationId));
    return rows.map((row) => row.salesOrganizationId);
  }

  // Counts a sales organization's sales areas of a channel
  async countByChannel(salesOrganizationId: string, distributionChannelId: string): Promise<number> {
    return this.db.$count(
      salesAreas,
      and(
        eq(salesAreas.salesOrganizationId, salesOrganizationId),
        eq(salesAreas.distributionChannelId, distributionChannelId),
      ),
    );
  }

  // Counts a sales organization's sales areas of a division
  async countByDivision(salesOrganizationId: string, divisionId: string): Promise<number> {
    return this.db.$count(
      salesAreas,
      and(eq(salesAreas.salesOrganizationId, salesOrganizationId), eq(salesAreas.divisionId, divisionId)),
    );
  }
}
