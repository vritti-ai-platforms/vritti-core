import { PurchasingOrganizationSiteDomainRepository } from '@domain/purchasing-organization/repositories/purchasing-organization-site.repository';
import { UserRoleAssignmentDomainRepository } from '@domain/user-role/repositories/user-role-assignment.repository';
import { Injectable } from '@nestjs/common';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import {
  type LegalEntityPurchasingContext,
  PurchasingOrgContextCacheService,
} from './purchasing-org-context-cache.service';

@Injectable()
export class PurchasingOrgContextResolverService {
  constructor(
    private readonly cache: PurchasingOrgContextCacheService,
    private readonly purchasingOrganizationSiteRepository: PurchasingOrganizationSiteDomainRepository,
    private readonly userRoleAssignmentRepository: UserRoleAssignmentDomainRepository,
  ) {}

  // Resolves the site contexts of a purchasing organization's sites through the cache
  async resolveSiteContexts(purchasingOrgId: string): Promise<NatsSiteContext[]> {
    const cached = await this.cache.getPurchasingOrgSites(purchasingOrgId);
    if (cached) return cached;

    const siteContexts = await this.purchasingOrganizationSiteRepository.findSiteContexts(purchasingOrgId);
    await this.cache.setPurchasingOrgSites(purchasingOrgId, siteContexts);
    return siteContexts;
  }

  // Resolves the purchasing groups a user is limited to in a purchasing organization; empty = every group (no
  // assignment there, an assignment without groups, or an org-wide role)
  async resolveCallerGroupIds(userId: string, purchasingOrgId: string): Promise<string[]> {
    const cached = await this.cache.getCallerGroups(userId, purchasingOrgId);
    if (cached) return cached.purchasingGroupIds;

    const grants = await this.userRoleAssignmentRepository.findPurchasingGroupGrants(userId, purchasingOrgId);
    const unlimited =
      grants.length === 0 || grants.some((grant) => grant.orgWide || grant.purchasingGroupIds.length === 0);
    const purchasingGroupIds = unlimited ? [] : [...new Set(grants.flatMap((grant) => grant.purchasingGroupIds))];

    await this.cache.setCallerGroups(userId, purchasingOrgId, { purchasingGroupIds });
    return purchasingGroupIds;
  }

  // Resolves the purchasing organizations a site belongs to through the cache
  async resolveSitePurchasingOrgIds(siteId: string): Promise<string[]> {
    const cached = await this.cache.getSitePurchasingOrgIds(siteId);
    if (cached) return cached;

    const purchasingOrgIds = await this.purchasingOrganizationSiteRepository.findIdsForSites([siteId]);
    await this.cache.setSitePurchasingOrgIds(siteId, purchasingOrgIds);
    return purchasingOrgIds;
  }

  // Resolves a legal entity's site contexts and the purchasing organizations serving any of its sites through the cache
  async resolveLegalEntity(legalEntityId: string): Promise<LegalEntityPurchasingContext> {
    const cached = await this.cache.getLegalEntity(legalEntityId);
    if (cached) return cached;

    const siteContexts = await this.purchasingOrganizationSiteRepository.findLegalEntitySiteContexts(legalEntityId);
    const purchasingOrgIds = await this.purchasingOrganizationSiteRepository.findIdsForSites(
      siteContexts.map((site) => site.siteId),
    );
    const context: LegalEntityPurchasingContext = { purchasingOrgIds, siteContexts };
    await this.cache.setLegalEntity(legalEntityId, context);
    return context;
  }
}
