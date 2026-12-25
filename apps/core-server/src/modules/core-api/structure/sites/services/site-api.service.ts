import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import { SalesAreaDomainService } from '@domain/sales-organization/services/sales-area.service';
import type { SiteDto } from '@domain/site/dto/entity/site.dto';
import type { CreateSiteInternalDto } from '@domain/site/dto/request/create-site-internal.dto';
import type { UpdateSiteInternalDto } from '@domain/site/dto/request/update-site-internal.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import type { UserRoleAssignment } from '@/db/schema';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import { InternalSupplierCodesGatewayService } from '@/modules/commerce-gateway/org-api/suppliers/services/internal-supplier-codes-gateway.service';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';
import type { SiteSelectQueryDto } from '../dto/request/site-select-query.dto';

@Injectable()
export class SiteService {
  private readonly logger = new Logger(SiteService.name);

  constructor(
    private readonly siteService: SiteDomainService,
    private readonly userRoleService: UserRoleDomainService,
    private readonly structureReferencesService: StructureReferencesGatewayService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly internalSupplierCodesService: InternalSupplierCodesGatewayService,
    private readonly salesAreaService: SalesAreaDomainService,
  ) {}

  // Creates a site, trading under one of its legal entity's registrations while the legal entity holds any
  async create(orgId: string, dto: CreateSiteInternalDto): Promise<SiteDto> {
    await this.assertRegistration(dto.legalEntityId, dto.registrationId, dto.address);
    return this.siteService.create(orgId, dto);
  }

  // Updates a site; the registration rule holds for what the site will have, so a legal entity registered since the
  // site was made gets the site's registration picked at its next edit. An internal supply sales area is one of its own
  // legal entity's. A new code goes to the site's internal supplier too, refused up front while another supplier has it
  async update(id: string, dto: UpdateSiteInternalDto): Promise<SuccessResponseDto> {
    const site = await this.siteService.findById(id);
    await this.assertRegistration(
      site.legalEntityId,
      dto.registrationId !== undefined ? dto.registrationId : site.registrationId,
      dto.address !== undefined ? dto.address : site.address,
    );
    if (dto.internalSupplySalesAreaId)
      await this.assertInternalSupplySalesArea(site.legalEntityId, dto.internalSupplySalesAreaId);
    const newCode = dto.code !== undefined && dto.code !== site.code ? dto.code : undefined;
    if (newCode) await this.internalSupplierCodesService.assertSiteCodeFree(site.organizationId, id, newCode);
    const updated = await this.siteService.update(id, dto);
    if (newCode) await this.internalSupplierCodesService.setSiteCode(site.organizationId, id, newCode);
    return updated;
  }

  // Lists all sites for an organization
  async findByOrg(orgId: string): Promise<SiteDto[]> {
    return this.siteService.findByOrg(orgId);
  }

  // Returns the organization's active sites as select options, optionally within one legal entity
  findForSelect(orgId: string, query: SiteSelectQueryDto): Promise<SelectQueryResult> {
    return this.siteService.findForSelect(orgId, query);
  }

  // The site types this organization has, as select options.
  findTypesForSelect(orgId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.siteService.findTypesForSelect(orgId, query);
  }

  // Returns a single site by ID
  async findById(id: string): Promise<SiteDto> {
    return this.siteService.findById(id);
  }

  // Lists role assignments targeting a site
  async findRoleAssignments(
    siteId: string,
  ): Promise<(UserRoleAssignment & { userName: string; userEmail: string; roleName: string })[]> {
    return this.userRoleService.findBySite(siteId);
  }

  // Returns the site's stored feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocksResponseDto> {
    return { featureLocks: await this.siteService.getFeatureLocks(id) };
  }

  // Replaces the site's feature lock deny-list
  async setFeatureLocks(id: string, dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    return this.siteService.setFeatureLocks(id, dto.featureLocks ?? null);
  }

  // Reorders a batch of sites within a legal entity
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.siteService.reorder(orgId, ids);
  }

  // Deletes a site commerce holds nothing of
  async remove(id: string): Promise<SuccessResponseDto> {
    const site = await this.siteService.findById(id);
    await this.structureReferencesService.assertNoRecords(
      site.organizationId,
      StructureOwnerValues.SITE,
      id,
      site.name,
    );
    const removed = await this.siteService.remove(id);
    await this.deletePayoutChannelsQuietly(id);
    return removed;
  }

  // Removes the deleted site's payout channels in commerce, never failing the delete that already happened
  private async deletePayoutChannelsQuietly(siteId: string): Promise<void> {
    try {
      await this.legalEntityPartiesService.payoutChannelsDeleteByScope({ siteId });
    } catch (error: unknown) {
      this.logger.warn(
        `Payout channels of deleted site ${siteId} were not removed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Refuses a internal supply sales area of another legal entity than the site's own
  private async assertInternalSupplySalesArea(legalEntityId: string, salesAreaId: string): Promise<void> {
    const salesArea = await this.salesAreaService.findByIdInOrg(salesAreaId);
    if (salesArea.legalEntityId !== legalEntityId) {
      throw new BadRequestException({
        label: 'Other Legal Entity',
        detail: `"${salesArea.salesOrganizationName}" sells for another legal entity; a site supplies other sites through a sales area of its own legal entity's sales organizations.`,
        errors: [{ field: 'internalSupplySalesAreaId', message: "Must be one of the site's legal entity's" }],
      });
    }
  }

  // Refuses a site without a registration while its legal entity holds active ones, a registration that isn't one of
  // them, and one registered in a region other than the site's address
  private async assertRegistration(
    legalEntityId: string,
    registrationId: string | null | undefined,
    address: Address,
  ): Promise<void> {
    const registrations = (await this.legalEntityPartiesService.listRegistrations(legalEntityId)).filter(
      (registration) => registration.isActive,
    );
    if (!registrationId) {
      if (registrations.length === 0) return;
      throw new BadRequestException({
        label: 'Tax Registration Needed',
        detail: 'The legal entity is registered for tax, so each of its sites trades under one of its registrations.',
        errors: [{ field: 'registrationId', message: 'Required' }],
      });
    }
    const registration = registrations.find((candidate) => candidate.id === registrationId);
    if (!registration) {
      throw new BadRequestException({
        label: 'Invalid Tax Registration',
        detail: "A site trades under one of its own legal entity's active registrations.",
        errors: [{ field: 'registrationId', message: "Must be one of the legal entity's active registrations" }],
      });
    }
    if (registration.jurisdictionName !== null && registration.jurisdictionName !== address.region) {
      throw new BadRequestException({
        label: 'Registration Outside Region',
        detail: `${registration.registrationNumber} is registered in ${registration.jurisdictionName}, so the site's address must be there too.`,
        errors: [{ field: 'address.region', message: `Must be ${registration.jurisdictionName}` }],
      });
    }
  }
}
