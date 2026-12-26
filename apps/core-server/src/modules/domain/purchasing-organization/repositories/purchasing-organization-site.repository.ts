import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, inArray, ne, sql } from '@vritti/api-sdk/drizzle-orm';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import {
  legalEntities,
  type PurchasingOrganizationSite,
  purchasingOrganizationSites,
  type Site,
  sites,
} from '@/db/schema';

export interface PurchasingOrganizationSiteDetail {
  siteId: string;
  siteName: string;
  siteCode: string;
  legalEntityId: string;
  legalEntityName: string;
  isStandard: boolean;
}

@Injectable()
export class PurchasingOrganizationSiteDomainRepository extends PrimaryBaseRepository<
  typeof purchasingOrganizationSites
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchasingOrganizationSites);
  }

  // Lists a purchasing organization's sites with their site and legal entity names
  async findByPurchasingOrg(purchasingOrganizationId: string): Promise<PurchasingOrganizationSiteDetail[]> {
    return this.db
      .select({
        siteId: sites.id,
        siteName: sites.name,
        siteCode: sites.code,
        legalEntityId: legalEntities.id,
        legalEntityName: legalEntities.name,
        isStandard: purchasingOrganizationSites.isStandard,
      })
      .from(purchasingOrganizationSites)
      .innerJoin(sites, eq(sites.id, purchasingOrganizationSites.siteId))
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(eq(purchasingOrganizationSites.purchasingOrganizationId, purchasingOrganizationId))
      .orderBy(asc(legalEntities.name), asc(sites.name));
  }

  // Lists every site membership of the organization's purchasing organizations
  async findByOrg(orgId: string): Promise<PurchasingOrganizationSite[]> {
    return this.model.findMany({ where: { organizationId: orgId } });
  }

  // Finds a site's membership in a purchasing organization
  async findMembership(
    purchasingOrganizationId: string,
    siteId: string,
  ): Promise<PurchasingOrganizationSite | undefined> {
    return this.model.findFirst({ where: { purchasingOrganizationId, siteId } });
  }

  // Finds the membership that makes a purchasing organization the site's standard one
  async findStandardForSite(siteId: string): Promise<PurchasingOrganizationSite | undefined> {
    return this.model.findFirst({ where: { siteId, isStandard: true } });
  }

  // Counts a site's memberships in purchasing organizations other than the given one
  async countOtherMemberships(siteId: string, purchasingOrganizationId: string): Promise<number> {
    return this.db.$count(
      purchasingOrganizationSites,
      and(
        eq(purchasingOrganizationSites.siteId, siteId),
        ne(purchasingOrganizationSites.purchasingOrganizationId, purchasingOrganizationId),
      ),
    );
  }

  // Finds a site of the organization, for checking a site may join one of its purchasing organizations
  async findSiteInOrg(orgId: string, siteId: string): Promise<Site | undefined> {
    const [row] = await this.db
      .select()
      .from(sites)
      .where(and(eq(sites.id, siteId), eq(sites.organizationId, orgId)))
      .limit(1);
    return row;
  }

  // Returns the workspace context (legal entity, its currency, timezone) of every site of a purchasing organization
  async findSiteContexts(purchasingOrganizationId: string): Promise<NatsSiteContext[]> {
    return this.db
      .select({
        siteId: sites.id,
        legalEntityId: sites.legalEntityId,
        currencyCode: legalEntities.currencyCode,
        timezone: sites.timezone,
        registrationId: sites.registrationId,
      })
      .from(purchasingOrganizationSites)
      .innerJoin(sites, eq(sites.id, purchasingOrganizationSites.siteId))
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(eq(purchasingOrganizationSites.purchasingOrganizationId, purchasingOrganizationId))
      .orderBy(asc(sites.id));
  }

  // Returns the workspace context of every site of a legal entity
  async findLegalEntitySiteContexts(legalEntityId: string): Promise<NatsSiteContext[]> {
    return this.db
      .select({
        siteId: sites.id,
        legalEntityId: sites.legalEntityId,
        currencyCode: legalEntities.currencyCode,
        timezone: sites.timezone,
        registrationId: sites.registrationId,
      })
      .from(sites)
      .innerJoin(legalEntities, eq(legalEntities.id, sites.legalEntityId))
      .where(eq(sites.legalEntityId, legalEntityId))
      .orderBy(asc(sites.id));
  }

  // Returns the ids of the purchasing organizations serving any of the given sites, a standard one first — for a single
  // site, the first id is its standard purchasing organization
  async findIdsForSites(siteIds: string[]): Promise<string[]> {
    if (siteIds.length === 0) return [];
    const rows = await this.db
      .select({ id: purchasingOrganizationSites.purchasingOrganizationId })
      .from(purchasingOrganizationSites)
      .where(inArray(purchasingOrganizationSites.siteId, siteIds))
      .groupBy(purchasingOrganizationSites.purchasingOrganizationId)
      .orderBy(
        desc(sql`bool_or(${purchasingOrganizationSites.isStandard})`),
        asc(purchasingOrganizationSites.purchasingOrganizationId),
      );
    return rows.map((row) => row.id);
  }
}
