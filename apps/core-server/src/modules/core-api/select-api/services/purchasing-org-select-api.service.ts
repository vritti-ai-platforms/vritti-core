import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { Injectable } from '@nestjs/common';
import { type SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingOrgContextResolverService } from '@/purchasing-org-context/purchasing-org-context-resolver.service';

export interface PurchasingOrgSelectWorkspace {
  legalEntityId?: string;
  siteId?: string;
}

@Injectable()
export class PurchasingOrgSelectApiService {
  constructor(
    private readonly purchasingOrganizationService: PurchasingOrganizationDomainService,
    private readonly purchasingOrgContext: PurchasingOrgContextResolverService,
  ) {}

  // The purchasing organizations the workspace reads as select options: a site's, those serving a legal entity's
  // sites, else every one of the organization
  async findForSelect(
    workspace: PurchasingOrgSelectWorkspace,
    query: SelectOptionsQueryDto,
  ): Promise<SelectQueryResult> {
    if (workspace.siteId) {
      const ids = await this.purchasingOrgContext.resolveSitePurchasingOrgIds(workspace.siteId);
      return this.purchasingOrganizationService.findForSelect(query, ids);
    }
    if (workspace.legalEntityId) {
      const { purchasingOrgIds } = await this.purchasingOrgContext.resolveLegalEntity(workspace.legalEntityId);
      return this.purchasingOrganizationService.findForSelect(query, purchasingOrgIds);
    }
    return this.purchasingOrganizationService.findForSelect(query);
  }
}
