import { SiteDomainRepository, type SiteWithLegalEntity } from '@domain/site/repositories/site.repository';
import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { CacheService } from '@vritti/api-sdk/cache';
import { NotFoundException } from '@vritti/api-sdk/exceptions';

const TTL_SECONDS = 5 * 60;
const PREFIX = 'owner:taxContext:v7';

export interface SiteTaxContext {
  siteId: string;
  name: string;
  legalEntityId: string;
  currencyCode: string;
  // The legal entity's country and the month its fiscal year starts in (1–12)
  countryCode: string;
  fiscalYearStartMonth: number;
  registrationId: string | null;
  address: Address;
  // The sales organization and channel the site supplies the organization's other sites under; null until the site's
  // internal supply sales area is set
  internalSupply: { salesOrganizationId: string; distributionChannelId: string } | null;
}

@Injectable()
export class SiteTaxContextService {
  constructor(
    private readonly siteRepository: SiteDomainRepository,
    private readonly cache: CacheService,
  ) {}

  // Returns each site's name and legal entity with its currency, country and fiscal year, and the site's tax registration
  // and address, cached; a site that no longer exists is an error
  async require(orgId: string, siteIds: string[]): Promise<Map<string, SiteTaxContext>> {
    const unique = [...new Set(siteIds)];
    const hits = await this.cache.mget<SiteTaxContext>(unique.map((siteId) => this.key(siteId)));
    const contexts = new Map<string, SiteTaxContext>();
    unique.forEach((siteId, index) => {
      const hit = hits[index];
      if (hit) contexts.set(siteId, hit);
    });

    const missing = unique.filter((siteId) => !contexts.has(siteId));
    if (missing.length > 0) {
      const fetched = (await this.siteRepository.findWithLegalEntityByIds(orgId, missing)).map(contextOf);
      await this.cache.mset(
        fetched.map((context) => ({ key: this.key(context.siteId), value: context })),
        TTL_SECONDS,
      );
      for (const context of fetched) contexts.set(context.siteId, context);
    }

    const notFound = unique.find((siteId) => !contexts.has(siteId));
    if (notFound) throw new NotFoundException(`Site ${notFound} was not found.`);
    return contexts;
  }

  // Drops one site's cached tax context — called whenever the site is changed
  async invalidate(siteId: string): Promise<void> {
    await this.cache.del(this.key(siteId));
  }

  // Builds the namespaced cache key
  private key(siteId: string): string {
    return `${PREFIX}:${siteId}`;
  }
}

// Reads a site's tax context off its row
function contextOf(site: SiteWithLegalEntity): SiteTaxContext {
  return {
    siteId: site.id,
    name: site.name,
    legalEntityId: site.legalEntityId,
    currencyCode: site.currencyCode,
    countryCode: site.countryCode,
    fiscalYearStartMonth: site.fiscalYearStartMonth,
    registrationId: site.registrationId,
    address: site.address,
    internalSupply:
      site.internalSupplySalesOrganizationId !== null && site.internalSupplyDistributionChannelId !== null
        ? {
            salesOrganizationId: site.internalSupplySalesOrganizationId,
            distributionChannelId: site.internalSupplyDistributionChannelId,
          }
        : null,
  };
}
