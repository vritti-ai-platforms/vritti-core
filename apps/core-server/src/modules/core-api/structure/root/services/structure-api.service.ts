import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { OrganizationDomainService } from '@domain/organization/services/organization.service';
import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import { SiteGroupDomainService } from '@domain/site-group/services/site-group.service';
import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureResponseDto } from '../../dto/response/structure-response.dto';

@Injectable()
export class StructureService {
  constructor(
    private readonly organizationService: OrganizationDomainService,
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly siteService: SiteDomainService,
    private readonly siteGroupService: SiteGroupDomainService,
    private readonly purchasingOrganizationService: PurchasingOrganizationDomainService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
  ) {}

  // Returns the organization structure aggregate
  async getStructure(orgId: string): Promise<StructureResponseDto> {
    const organization = await this.organizationService.getById(orgId);
    if (!organization) throw new NotFoundException('Organization not found.');

    const [
      legalEntities,
      legalNames,
      taxRegistrations,
      siteGroups,
      purchasingOrganizations,
      purchasingOrganizationSites,
      sites,
    ] = await Promise.all([
      this.legalEntityService.listByOrg(orgId),
      this.legalEntityPartiesService.listLegalNames(),
      this.legalEntityPartiesService.listAllRegistrations(),
      this.siteGroupService.findByOrg(orgId),
      this.purchasingOrganizationService.findByOrg(orgId),
      this.purchasingOrganizationService.findMembershipsByOrg(orgId),
      this.siteService.findByOrg(orgId),
    ]);

    const legalNameById = new Map(legalNames.map((entry) => [entry.legalEntityId, entry.legalName]));
    return StructureResponseDto.from(
      organization,
      legalEntities.map((legalEntity) => ({ ...legalEntity, legalName: legalNameById.get(legalEntity.id) ?? null })),
      taxRegistrations,
      siteGroups,
      purchasingOrganizations,
      purchasingOrganizationSites,
      sites,
    );
  }
}
