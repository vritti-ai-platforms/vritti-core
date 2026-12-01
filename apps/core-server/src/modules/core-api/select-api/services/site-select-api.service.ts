import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingOrgContextResolverService } from '@/purchasing-org-context/purchasing-org-context-resolver.service';
import type { SiteSelectQueryDto } from '../dto/site-select-query.dto';

export interface SiteSelectWorkspace {
  legalEntityId?: string;
  purchasingOrganizationId?: string;
}

@Injectable()
export class SiteSelectApiService {
  private readonly logger = new Logger(SiteSelectApiService.name);

  constructor(
    private readonly siteService: SiteDomainService,
    private readonly purchasingOrgContext: PurchasingOrgContextResolverService,
    private readonly nats: NatsClientService,
  ) {}

  // The workspace's active sites as select options — a purchasing organization's sites, else the legal entity's — kept
  // to the asked ids, or in a legal entity to the sites that do not carry an item yet (commerce-service resolves which do)
  async findForSelect(workspace: SiteSelectWorkspace, query: SiteSelectQueryDto): Promise<SelectQueryResult> {
    const { ids, notCarrying, ...select } = query;
    if (workspace.purchasingOrganizationId) {
      const ownSiteIds = (await this.purchasingOrgContext.resolveSiteContexts(workspace.purchasingOrganizationId)).map(
        (site) => site.siteId,
      );
      return this.siteService.findForPurchasingOrgSelect(
        ids ? ownSiteIds.filter((id) => ids.includes(id)) : ownSiteIds,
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
}
