import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { Injectable } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { type SelectModeQueryOf, type SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingOrgContextResolverService } from '@/context/purchasing-org-context/purchasing-org-context-resolver.service';
import {
  PURCHASING_ORGANIZATION_SELECT_MODES,
  PurchasingOrganizationSelectModeValues,
} from '../dto/purchasing-organization-select-query.dto';

export interface PurchasingOrgSelectWorkspace {
  legalEntityId?: string;
  siteId?: string;
}

@Injectable()
export class PurchasingOrgSelectApiService {
  constructor(
    private readonly purchasingOrganizationService: PurchasingOrganizationDomainService,
    private readonly purchasingOrgContext: PurchasingOrgContextResolverService,
    private readonly nats: NatsClientService,
  ) {}

  // The purchasing organizations the workspace reads as select options, in the request's mode: plain lists them all,
  // notEnrolledForSupplier leaves out those the supplier is already enrolled in — the ones it can still be added to
  async findForSelect(
    workspace: PurchasingOrgSelectWorkspace,
    query: SelectModeQueryOf<typeof PURCHASING_ORGANIZATION_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    switch (query.mode) {
      case PurchasingOrganizationSelectModeValues.NOT_ENROLLED_FOR_SUPPLIER: {
        const { supplierId, ...options } = query;
        const enrolledIds = await this.nats.send<string[]>('commerce', 'org.suppliers.poEnrollments.findIds', {
          supplierId,
        });
        const excludeIds = [options.excludeIds, ...enrolledIds].filter(Boolean).join(',');
        return this.findInWorkspace(workspace, { ...options, excludeIds: excludeIds || undefined });
      }
      default:
        return this.findInWorkspace(workspace, query);
    }
  }

  // The purchasing organizations the workspace reads: a site's, those serving a legal entity's sites, else every one of
  // the organization
  private async findInWorkspace(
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
