import { Injectable } from '@nestjs/common';
import { CacheService } from '@vritti/api-sdk/cache';
import type { NatsSiteContext } from '@vritti/platform/tenancy';

const TTL_SECONDS = 5 * 60;
const PREFIX = 'soctx';

// What a sales-org workspace carries: its legal entity with that entity's currency, and the sites delivering for its
// areas
export interface SalesOrgContext {
  legalEntityId: string;
  leCurrencyCode: string;
  siteContexts: NatsSiteContext[];
}

@Injectable()
export class SalesOrgContextCacheService {
  constructor(private readonly cache: CacheService) {}

  // Returns the cached context of a sales organization, or null on miss
  async get(salesOrgId: string): Promise<SalesOrgContext | null> {
    return this.cache.get<SalesOrgContext>(`${PREFIX}:${salesOrgId}`);
  }

  // Stores the context of a sales organization with a TTL backstop
  async set(salesOrgId: string, context: SalesOrgContext): Promise<void> {
    await this.cache.set(`${PREFIX}:${salesOrgId}`, context, TTL_SECONDS);
  }

  // Returns the cached sales organizations a site delivers for, or null on miss
  async getSiteSalesOrgIds(siteId: string): Promise<string[] | null> {
    return this.cache.get<string[]>(`${PREFIX}:site:${siteId}`);
  }

  // Stores the sales organizations a site delivers for with a TTL backstop
  async setSiteSalesOrgIds(siteId: string, salesOrgIds: string[]): Promise<void> {
    await this.cache.set(`${PREFIX}:site:${siteId}`, salesOrgIds, TTL_SECONDS);
  }

  // Returns the cached sales organizations an organization's sites supply each other through, or null on miss
  async getSupplyingSalesOrgIds(orgId: string): Promise<string[] | null> {
    return this.cache.get<string[]>(`${PREFIX}:supply:${orgId}`);
  }

  // Stores the sales organizations an organization's sites supply each other through with a TTL backstop
  async setSupplyingSalesOrgIds(orgId: string, salesOrgIds: string[]): Promise<void> {
    await this.cache.set(`${PREFIX}:supply:${orgId}`, salesOrgIds, TTL_SECONDS);
  }

  // Drops every cached sales-org context, called when a sales organization, its areas or their sites change
  async invalidateAll(): Promise<void> {
    const keys = await this.cache.scanKeys(`${PREFIX}:*`);
    if (keys.length) await this.cache.del(...keys);
  }
}
