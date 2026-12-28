import { SalesAreaDomainRepository } from '@domain/sales-organization/repositories/sales-area.repository';
import { SalesOrganizationDomainRepository } from '@domain/sales-organization/repositories/sales-organization.repository';
import { SalesOrganizationChannelDomainRepository } from '@domain/sales-organization/repositories/sales-organization-channel.repository';
import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { type SalesOrgContext, SalesOrgContextCacheService } from './sales-org-context-cache.service';

@Injectable()
export class SalesOrgContextResolverService {
  constructor(
    private readonly cache: SalesOrgContextCacheService,
    private readonly salesOrganizationRepository: SalesOrganizationDomainRepository,
    private readonly salesAreaRepository: SalesAreaDomainRepository,
    private readonly channelRepository: SalesOrganizationChannelDomainRepository,
  ) {}

  // Resolves a sales organization's workspace context through the cache
  async resolve(salesOrgId: string): Promise<SalesOrgContext> {
    const cached = await this.cache.get(salesOrgId);
    if (cached) return cached;

    const salesOrganization = await this.salesOrganizationRepository.findWorkspaceContext(salesOrgId);
    if (!salesOrganization) throw new NotFoundException('Sales organization not found.');
    const context: SalesOrgContext = {
      legalEntityId: salesOrganization.legalEntityId,
      leCurrencyCode: salesOrganization.leCurrencyCode,
      siteContexts: await this.channelRepository.findSalesOrgSiteContexts(salesOrgId),
    };
    await this.cache.set(salesOrgId, context);
    return context;
  }

  // Resolves the sales organizations a site delivers for through the cache
  async resolveSiteSalesOrgIds(siteId: string): Promise<string[]> {
    const cached = await this.cache.getSiteSalesOrgIds(siteId);
    if (cached) return cached;

    const salesOrgIds = await this.channelRepository.findSalesOrgIdsForSite(siteId);
    await this.cache.setSiteSalesOrgIds(siteId, salesOrgIds);
    return salesOrgIds;
  }

  // Resolves the sales organizations an organization's sites supply each other through, whose catalogs its purchasing
  // organizations buy from, through the cache
  async resolveSupplyingSalesOrgIds(orgId: string): Promise<string[]> {
    const cached = await this.cache.getSupplyingSalesOrgIds(orgId);
    if (cached) return cached;

    const salesOrgIds = await this.salesAreaRepository.findSupplyingSalesOrgIds(orgId);
    await this.cache.setSupplyingSalesOrgIds(orgId, salesOrgIds);
    return salesOrgIds;
  }
}
