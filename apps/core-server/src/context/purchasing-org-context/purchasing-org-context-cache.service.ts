import { Injectable } from '@nestjs/common';
import { CacheService } from '@vritti/api-sdk/cache';
import type { NatsSiteContext } from '@vritti/platform/tenancy';

const TTL_SECONDS = 5 * 60;
const PREFIX = 'poctx';

export interface LegalEntityPurchasingContext {
  purchasingOrgIds: string[];
  siteContexts: NatsSiteContext[];
}

export interface CallerPurchasingGroups {
  purchasingGroupIds: string[];
}

@Injectable()
export class PurchasingOrgContextCacheService {
  constructor(private readonly cache: CacheService) {}

  // Returns the cached site contexts of a purchasing organization, or null on miss
  async getPurchasingOrgSites(purchasingOrgId: string): Promise<NatsSiteContext[] | null> {
    return this.cache.get<NatsSiteContext[]>(this.key('po', purchasingOrgId));
  }

  // Stores the site contexts of a purchasing organization with a TTL backstop
  async setPurchasingOrgSites(purchasingOrgId: string, siteContexts: NatsSiteContext[]): Promise<void> {
    await this.cache.set(this.key('po', purchasingOrgId), siteContexts, TTL_SECONDS);
  }

  // Returns the cached purchasing organization ids serving a site, or null on miss
  async getSitePurchasingOrgIds(siteId: string): Promise<string[] | null> {
    return this.cache.get<string[]>(this.key('site', siteId));
  }

  // Stores the purchasing organization ids serving a site with a TTL backstop
  async setSitePurchasingOrgIds(siteId: string, purchasingOrgIds: string[]): Promise<void> {
    await this.cache.set(this.key('site', siteId), purchasingOrgIds, TTL_SECONDS);
  }

  // Returns the cached purchasing context of a legal entity, or null on miss
  async getLegalEntity(legalEntityId: string): Promise<LegalEntityPurchasingContext | null> {
    return this.cache.get<LegalEntityPurchasingContext>(this.key('le', legalEntityId));
  }

  // Stores the purchasing context of a legal entity with a TTL backstop
  async setLegalEntity(legalEntityId: string, value: LegalEntityPurchasingContext): Promise<void> {
    await this.cache.set(this.key('le', legalEntityId), value, TTL_SECONDS);
  }

  // Returns the cached purchasing groups a user is limited to in a purchasing organization, or null on miss
  async getCallerGroups(userId: string, purchasingOrgId: string): Promise<CallerPurchasingGroups | null> {
    return this.cache.get<CallerPurchasingGroups>(this.key('groups', `${userId}:${purchasingOrgId}`));
  }

  // Stores the purchasing groups a user is limited to in a purchasing organization with a TTL backstop
  async setCallerGroups(userId: string, purchasingOrgId: string, value: CallerPurchasingGroups): Promise<void> {
    await this.cache.set(this.key('groups', `${userId}:${purchasingOrgId}`), value, TTL_SECONDS);
  }

  // Drops the cached purchasing groups of one user, called when their role assignments change
  async invalidateUser(userId: string): Promise<void> {
    const keys = await this.cache.scanKeys(`${PREFIX}:groups:${userId}:*`);
    if (keys.length) await this.cache.del(...keys);
  }

  // Drops every cached purchasing context, called when a purchasing organization, its sites or a site's context change
  async invalidateAll(): Promise<void> {
    const keys = await this.cache.scanKeys(`${PREFIX}:*`);
    if (keys.length) await this.cache.del(...keys);
  }

  // Builds the namespaced cache key
  private key(kind: 'po' | 'site' | 'le' | 'groups', id: string): string {
    return `${PREFIX}:${kind}:${id}`;
  }
}
