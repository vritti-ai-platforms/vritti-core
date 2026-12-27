import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { SelectModeQueryOf, SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingOrgContextResolverService } from '@/context/purchasing-org-context/purchasing-org-context-resolver.service';
import { SalesOrgContextResolverService } from '@/context/sales-org-context/sales-org-context-resolver.service';
import {
  type OrganizationSiteSelectQueryDto,
  SITE_SELECT_MODES,
  SiteSelectModeValues,
  type SiteSelectQueryDto,
} from '../dto/site-select-query.dto';

export interface SiteSelectWorkspace {
  orgId: string;
  legalEntityId?: string;
  purchasingOrganizationId?: string;
  salesOrganizationId?: string;
  siteId?: string;
}

const NO_OPTIONS: SelectQueryResult = { options: [], hasMore: false, totalCount: 0 };

@Injectable()
export class SiteSelectApiService {
  private readonly logger = new Logger(SiteSelectApiService.name);

  constructor(
    private readonly siteService: SiteDomainService,
    private readonly purchasingOrgContext: PurchasingOrgContextResolverService,
    private readonly salesOrgContext: SalesOrgContextResolverService,
    private readonly nats: NatsClientService,
  ) {}

  // Site options in the request's mode: workspace lists the session workspace's active sites, organization every active
  // site of the organization (only in the organization workspace)
  findForSelect(
    workspace: SiteSelectWorkspace,
    query: SelectModeQueryOf<typeof SITE_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    switch (query.mode) {
      case SiteSelectModeValues.ORGANIZATION:
        return this.findForOrganizationSelect(workspace, query);
      default:
        return this.findForWorkspaceSelect(workspace, query);
    }
  }

  // The workspace's active sites as select options — a purchasing organization's sites, else the legal entity's — kept
  // to the asked ids or to another company's than a given site's, or in a legal entity to the sites that do not carry an item yet (commerce-service resolves which do)
  private async findForWorkspaceSelect(
    workspace: SiteSelectWorkspace,
    query: SiteSelectQueryDto,
  ): Promise<SelectQueryResult> {
    const { ids, notCarrying, ofOtherCompanyThan, mode: _mode, ...select } = query;
    if (workspace.purchasingOrganizationId) {
      const ownSites = await this.purchasingOrgContext.resolveSiteContexts(workspace.purchasingOrganizationId);
      const excludedLegalEntityId = ofOtherCompanyThan
        ? (await this.siteService.findById(ofOtherCompanyThan)).legalEntityId
        : undefined;
      const ownSiteIds = ownSites
        .filter((site) => site.legalEntityId !== excludedLegalEntityId)
        .map((site) => site.siteId);
      return this.siteService.findForPurchasingOrgSelect(
        ids ? ownSiteIds.filter((id) => ids.includes(id)) : ownSiteIds,
        select,
      );
    }
    // A sales organization's workspace offers the sites that deliver for it
    if (workspace.salesOrganizationId) {
      const deliveringSiteIds = (await this.salesOrgContext.resolve(workspace.salesOrganizationId)).siteContexts.map(
        (site) => site.siteId,
      );
      return this.siteService.findForPurchasingOrgSelect(
        ids ? deliveringSiteIds.filter((id) => ids.includes(id)) : deliveringSiteIds,
        select,
      );
    }
    if (notCarrying) {
      this.logger.log(`le.inventoryItems.sites.siteIds — inventoryItemId: ${notCarrying}`);
      const carryingSiteIds = await this.nats.send<string[]>('commerce', 'le.inventoryItems.sites.siteIds', {
        inventoryItemId: notCarrying,
      });
      return this.siteService.findForLegalEntitySelect(workspace.legalEntityId, select, {
        siteIds: ids,
        excludeSiteIds: carryingSiteIds,
      });
    }
    return this.siteService.findForLegalEntitySelect(workspace.legalEntityId, select, { siteIds: ids });
  }

  // The organization's active sites as select options, in the organization workspace only, kept on request to one legal
  // entity's and to some site types, and leaving out the sites that already are internal suppliers (commerce-service
  // knows which)
  private async findForOrganizationSelect(
    workspace: SiteSelectWorkspace,
    query: OrganizationSiteSelectQueryDto,
  ): Promise<SelectQueryResult> {
    if (workspace.legalEntityId || workspace.purchasingOrganizationId || workspace.siteId) return NO_OPTIONS;
    const { notInternalSupplier, mode: _mode, ...select } = query;
    if (!notInternalSupplier) return this.siteService.findForSelect(workspace.orgId, select);
    this.logger.log('org.suppliers.findSupplyingSiteIds');
    const supplyingSiteIds = await this.nats.send<string[]>('commerce', 'org.suppliers.findSupplyingSiteIds', {});
    return this.siteService.findForSelect(workspace.orgId, select, { excludeSiteIds: supplyingSiteIds });
  }
}
