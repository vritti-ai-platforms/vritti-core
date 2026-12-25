import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { DistributionChannelDomainService } from '@domain/organization/services/distribution-channel.service';
import { DivisionDomainService } from '@domain/organization/services/division.service';
import { OrganizationDomainService } from '@domain/organization/services/organization.service';
import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { SalesAreaDomainService } from '@domain/sales-organization/services/sales-area.service';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable } from '@nestjs/common';
import { InternalServerErrorException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureResponseDto } from '../../dto/response/structure-response.dto';

@Injectable()
export class StructureService {
  constructor(
    private readonly organizationService: OrganizationDomainService,
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly siteService: SiteDomainService,
    private readonly purchasingOrganizationService: PurchasingOrganizationDomainService,
    private readonly salesOrganizationService: SalesOrganizationDomainService,
    private readonly salesAreaService: SalesAreaDomainService,
    private readonly divisionService: DivisionDomainService,
    private readonly channelService: DistributionChannelDomainService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
  ) {}

  // Returns the organization structure aggregate
  async getStructure(orgId: string): Promise<StructureResponseDto> {
    const organization = await this.organizationService.getById(orgId);
    if (!organization) throw new NotFoundException('Organization not found.');

    const [
      legalEntities,
      tradeNames,
      taxRegistrations,
      purchasingOrganizations,
      purchasingOrganizationSites,
      salesOrganizations,
      salesAreas,
      deliveringSites,
      divisions,
      salesOrganizationDivisions,
      distributionChannels,
      salesOrganizationChannels,
      sites,
    ] = await Promise.all([
      this.legalEntityService.listByOrg(orgId),
      this.legalEntityPartiesService.listTradeNames(),
      this.legalEntityPartiesService.listAllRegistrations(),
      this.purchasingOrganizationService.findByOrg(orgId),
      this.purchasingOrganizationService.findMembershipsByOrg(orgId),
      this.salesOrganizationService.findByOrg(orgId),
      this.salesAreaService.findByOrg(orgId),
      this.salesOrganizationService.findDeliveringSitesByOrg(orgId),
      this.divisionService.findByOrg(orgId),
      this.salesOrganizationService.findDivisionAssignmentsByOrg(orgId),
      this.channelService.findByOrg(orgId),
      this.salesOrganizationService.findChannelAssignmentsByOrg(orgId),
      this.siteService.findByOrg(orgId),
    ]);

    const tradeNameById = new Map(tradeNames.map((entry) => [entry.legalEntityId, entry.tradeName]));
    return StructureResponseDto.from(
      organization,
      legalEntities.map((legalEntity) => {
        const tradeName = tradeNameById.get(legalEntity.id);
        if (tradeName === undefined) {
          throw new InternalServerErrorException(
            `Legal entity "${legalEntity.name}" (${legalEntity.id}) has no party.`,
          );
        }
        return { ...legalEntity, tradeName };
      }),
      taxRegistrations,
      purchasingOrganizations,
      purchasingOrganizationSites,
      {
        salesOrganizations,
        salesAreas,
        deliveringSites,
        divisions,
        salesOrganizationDivisions,
        distributionChannels,
        salesOrganizationChannels,
      },
      sites,
    );
  }
}
