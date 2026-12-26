import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, notInArray } from '@vritti/api-sdk/drizzle-orm';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import {
  distributionChannels,
  legalEntities,
  type Site,
  salesOrganizationChannelSites,
  salesOrganizationChannels,
  sites,
} from '@/db/schema';

export interface SalesOrganizationChannelDetail {
  distributionChannelId: string;
  channelName: string;
  channelCode: string;
}

export interface DeliveringSiteDetail {
  distributionChannelId: string;
  channelName: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  legalEntityId: string;
  legalEntityName: string;
}

@Injectable()
export class SalesOrganizationChannelDomainRepository extends PrimaryBaseRepository<typeof salesOrganizationChannels> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesOrganizationChannels);
  }

  // Lists the channels a sales organization sells through, in the channels' display order
  async findBySalesOrg(salesOrganizationId: string): Promise<SalesOrganizationChannelDetail[]> {
    return this.db
      .select({
        distributionChannelId: distributionChannels.id,
        channelName: distributionChannels.name,
        channelCode: distributionChannels.code,
      })
      .from(salesOrganizationChannels)
      .innerJoin(distributionChannels, eq(distributionChannels.id, salesOrganizationChannels.distributionChannelId))
      .where(eq(salesOrganizationChannels.salesOrganizationId, salesOrganizationId))
      .orderBy(asc(distributionChannels.sortOrder), asc(distributionChannels.name));
  }

  // Lists every channel assignment of the organization's sales organizations
  async findByOrg(orgId: string): Promise<{ salesOrganizationId: string; distributionChannelId: string }[]> {
    return this.db
      .select({
        salesOrganizationId: salesOrganizationChannels.salesOrganizationId,
        distributionChannelId: salesOrganizationChannels.distributionChannelId,
      })
      .from(salesOrganizationChannels)
      .where(eq(salesOrganizationChannels.organizationId, orgId));
  }

  // Finds the organization's channels among the given ids
  async findChannels(orgId: string, ids: string[]): Promise<{ id: string; name: string }[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({ id: distributionChannels.id, name: distributionChannels.name })
      .from(distributionChannels)
      .where(and(eq(distributionChannels.organizationId, orgId), inArray(distributionChannels.id, ids)));
  }

  // Whether a sales organization sells through a channel
  async sellsThrough(salesOrganizationId: string, distributionChannelId: string): Promise<boolean> {
    const count = await this.db.$count(
      salesOrganizationChannels,
      and(
        eq(salesOrganizationChannels.salesOrganizationId, salesOrganizationId),
        eq(salesOrganizationChannels.distributionChannelId, distributionChannelId),
      ),
    );
    return count > 0;
  }

  // Replaces the channels a sales organization sells through; none switches every one off
  async replace(orgId: string, salesOrganizationId: string, distributionChannelIds: string[]): Promise<void> {
    if (distributionChannelIds.length === 0) {
      await this.db
        .delete(salesOrganizationChannels)
        .where(eq(salesOrganizationChannels.salesOrganizationId, salesOrganizationId));
      return;
    }
    await this.db
      .delete(salesOrganizationChannels)
      .where(
        and(
          eq(salesOrganizationChannels.salesOrganizationId, salesOrganizationId),
          notInArray(salesOrganizationChannels.distributionChannelId, distributionChannelIds),
        ),
      );
    await this.db
      .insert(salesOrganizationChannels)
      .values(
        distributionChannelIds.map((distributionChannelId) => ({
          organizationId: orgId,
          salesOrganizationId,
          distributionChannelId,
        })),
      )
      .onConflictDoNothing();
  }

  // Lists the sites allowed to ship for a sales organization's channels, by channel then site
  async findDeliveringSites(salesOrganizationId: string): Promise<DeliveringSiteDetail[]> {
    return this.db
      .select({
        distributionChannelId: distributionChannels.id,
        channelName: distributionChannels.name,
        siteId: sites.id,
        siteName: sites.name,
        siteCode: sites.code,
        legalEntityId: legalEntities.id,
        legalEntityName: legalEntities.name,
      })
      .from(salesOrganizationChannelSites)
      .innerJoin(distributionChannels, eq(distributionChannels.id, salesOrganizationChannelSites.distributionChannelId))
      .innerJoin(sites, eq(sites.id, salesOrganizationChannelSites.siteId))
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(eq(salesOrganizationChannelSites.salesOrganizationId, salesOrganizationId))
      .orderBy(asc(distributionChannels.sortOrder), asc(distributionChannels.name), asc(sites.name));
  }

  // Lists every delivering site of the organization's sales organizations
  async findDeliveringSitesByOrg(
    orgId: string,
  ): Promise<{ salesOrganizationId: string; distributionChannelId: string; siteId: string }[]> {
    return this.db
      .select({
        salesOrganizationId: salesOrganizationChannelSites.salesOrganizationId,
        distributionChannelId: salesOrganizationChannelSites.distributionChannelId,
        siteId: salesOrganizationChannelSites.siteId,
      })
      .from(salesOrganizationChannelSites)
      .where(eq(salesOrganizationChannelSites.organizationId, orgId));
  }

  // Counts the sites allowed to ship for one of a sales organization's channels
  async countDeliveringSites(salesOrganizationId: string, distributionChannelId: string): Promise<number> {
    return this.db.$count(
      salesOrganizationChannelSites,
      and(
        eq(salesOrganizationChannelSites.salesOrganizationId, salesOrganizationId),
        eq(salesOrganizationChannelSites.distributionChannelId, distributionChannelId),
      ),
    );
  }

  // Finds a site's link to a sales organization's channel
  async findDeliveringSite(
    salesOrganizationId: string,
    distributionChannelId: string,
    siteId: string,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .select({ id: salesOrganizationChannelSites.id })
      .from(salesOrganizationChannelSites)
      .where(
        and(
          eq(salesOrganizationChannelSites.salesOrganizationId, salesOrganizationId),
          eq(salesOrganizationChannelSites.distributionChannelId, distributionChannelId),
          eq(salesOrganizationChannelSites.siteId, siteId),
        ),
      )
      .limit(1);
    return row;
  }

  // Allows a site to ship for a sales organization's channel
  async addDeliveringSite(values: {
    organizationId: string;
    salesOrganizationId: string;
    distributionChannelId: string;
    siteId: string;
  }): Promise<void> {
    await this.db.insert(salesOrganizationChannelSites).values(values);
  }

  // Stops a site shipping for a sales organization's channel
  async removeDeliveringSite(id: string): Promise<void> {
    await this.db.delete(salesOrganizationChannelSites).where(eq(salesOrganizationChannelSites.id, id));
  }

  // Finds a site of the organization, for checking it may ship for a sales organization
  async findSiteInOrg(orgId: string, siteId: string): Promise<Site | undefined> {
    const [row] = await this.db
      .select()
      .from(sites)
      .where(and(eq(sites.id, siteId), eq(sites.organizationId, orgId)))
      .limit(1);
    return row;
  }

  // Returns the workspace context of every site allowed to ship for any of a sales organization's channels
  async findSalesOrgSiteContexts(salesOrganizationId: string): Promise<NatsSiteContext[]> {
    return this.db
      .selectDistinct({
        siteId: sites.id,
        legalEntityId: sites.legalEntityId,
        currencyCode: legalEntities.currencyCode,
        timezone: sites.timezone,
        registrationId: sites.registrationId,
      })
      .from(salesOrganizationChannelSites)
      .innerJoin(sites, eq(sites.id, salesOrganizationChannelSites.siteId))
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(eq(salesOrganizationChannelSites.salesOrganizationId, salesOrganizationId))
      .orderBy(asc(sites.id));
  }

  // Returns the sales organizations a site delivers for, through any of their channels
  async findSalesOrgIdsForSite(siteId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ salesOrganizationId: salesOrganizationChannelSites.salesOrganizationId })
      .from(salesOrganizationChannelSites)
      .where(eq(salesOrganizationChannelSites.siteId, siteId))
      .orderBy(asc(salesOrganizationChannelSites.salesOrganizationId));
    return rows.map((row) => row.salesOrganizationId);
  }
}
