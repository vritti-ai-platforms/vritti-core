import type { PurchasingGroupsSelectQueryDto } from '@commerce/purchasing-groups/dto/request/purchasing-groups-select-query.dto';
import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import type { PurchasingOrganizationDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization.dto';
import type { PurchasingOrganizationSiteDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization-site.dto';
import type { AddPurchasingOrganizationSiteInternalDto } from '@domain/purchasing-organization/dto/request/add-purchasing-organization-site-internal.dto';
import type { CreatePurchasingOrganizationInternalDto } from '@domain/purchasing-organization/dto/request/create-purchasing-organization-internal.dto';
import type { UpdatePurchasingOrganizationInternalDto } from '@domain/purchasing-organization/dto/request/update-purchasing-organization-internal.dto';
import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import type { AssignmentWithNames } from '@domain/user-role/repositories/user-role-assignment.repository';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingGroupsGatewayService } from '@/modules/commerce-gateway/org-api/purchasing-groups/services/purchasing-groups-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import type { OrgStructureSelectQueryDto } from '../../dto/request/org-structure-select-query.dto';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';

@Injectable()
export class PurchasingOrganizationService {
  constructor(
    private readonly purchasingOrganizationService: PurchasingOrganizationDomainService,
    private readonly userRoleService: UserRoleDomainService,
    private readonly catalogService: CatalogDomainService,
    private readonly purchasingGroupsGatewayService: PurchasingGroupsGatewayService,
    private readonly structureReferencesService: StructureReferencesGatewayService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Creates a purchasing organization
  async create(orgId: string, dto: CreatePurchasingOrganizationInternalDto): Promise<PurchasingOrganizationDto> {
    return this.purchasingOrganizationService.create(orgId, dto);
  }

  // Adds a site to a purchasing organization
  async addSite(id: string, dto: AddPurchasingOrganizationSiteInternalDto): Promise<SuccessResponseDto> {
    return this.purchasingOrganizationService.addSite(id, dto);
  }

  // Updates a purchasing organization
  async update(id: string, dto: UpdatePurchasingOrganizationInternalDto): Promise<SuccessResponseDto> {
    return this.purchasingOrganizationService.update(id, dto);
  }

  // Makes a purchasing organization the site's standard one
  async setStandard(id: string, siteId: string): Promise<SuccessResponseDto> {
    return this.purchasingOrganizationService.setStandard(id, siteId);
  }

  // Replaces the purchasing organization's feature lock deny-list, expanded against the active catalog
  async setFeatureLocks(id: string, dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    const featureLocks = dto.featureLocks ?? null;
    const snapshot = featureLocks ? await this.catalogService.getActiveSnapshot() : null;
    return this.purchasingOrganizationService.setFeatureLocks(id, featureLocks, snapshot);
  }

  // Reorders the organization's purchasing organizations
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.purchasingOrganizationService.reorder(orgId, ids);
  }

  // Returns a single purchasing organization
  async findById(id: string): Promise<PurchasingOrganizationDto> {
    return this.purchasingOrganizationService.findById(id);
  }

  // Lists the organization's purchasing organizations
  async findByOrg(orgId: string): Promise<PurchasingOrganizationDto[]> {
    return this.purchasingOrganizationService.findByOrg(orgId);
  }

  // Returns purchasing organizations as select options
  findForSelect(query: OrgStructureSelectQueryDto): Promise<SelectQueryResult> {
    return this.purchasingOrganizationService.findForSelect(query);
  }

  // Lists a purchasing organization's sites
  async listSites(id: string): Promise<PurchasingOrganizationSiteDto[]> {
    return this.purchasingOrganizationService.listSites(id);
  }

  // Lists role assignments targeting a purchasing organization
  async findRoleAssignments(id: string): Promise<AssignmentWithNames[]> {
    return this.userRoleService.findByPurchasingOrg(id);
  }

  // Returns the organization's purchasing groups a role assignment in the purchasing organization may be limited to;
  // groups are org-wide, so the purchasing organization only has to exist
  async findPurchasingGroupsForSelect(id: string, query: PurchasingGroupsSelectQueryDto): Promise<SelectQueryResult> {
    await this.purchasingOrganizationService.findById(id);
    return this.purchasingGroupsGatewayService.findForSelect(query);
  }

  // Returns the purchasing organization's stored feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocksResponseDto> {
    return { featureLocks: await this.purchasingOrganizationService.getFeatureLocks(id) };
  }

  // Deletes a purchasing organization commerce holds nothing of
  async remove(id: string): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.purchasingOrganizationService.findById(id);
    await this.structureReferencesService.assertNoRecords(
      purchasingOrganization.organizationId,
      StructureOwnerValues.PURCHASING_ORG,
      id,
      purchasingOrganization.name,
    );
    return this.purchasingOrganizationService.remove(id);
  }

  // Removes a site from a purchasing organization that holds no commerce records of it
  async removeSite(id: string, siteId: string): Promise<SuccessResponseDto> {
    const [purchasingOrganization, site] = await Promise.all([
      this.purchasingOrganizationService.findById(id),
      this.siteService.findById(siteId),
    ]);
    await this.structureReferencesService.assertNoSiteRecordsWithin(
      purchasingOrganization.organizationId,
      site,
      purchasingOrganization,
    );
    return this.purchasingOrganizationService.removeSite(id, siteId);
  }
}
