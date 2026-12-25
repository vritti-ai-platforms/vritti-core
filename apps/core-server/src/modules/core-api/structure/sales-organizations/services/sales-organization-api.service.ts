import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import type { DeliveringSiteDto } from '@domain/sales-organization/dto/entity/delivering-site.dto';
import type { SalesAreaDto } from '@domain/sales-organization/dto/entity/sales-area.dto';
import type { SalesOrganizationDto } from '@domain/sales-organization/dto/entity/sales-organization.dto';
import type { SalesOrganizationChannelDto } from '@domain/sales-organization/dto/entity/sales-organization-channel.dto';
import type { SalesOrganizationDivisionDto } from '@domain/sales-organization/dto/entity/sales-organization-division.dto';
import type { AddDeliveringSiteInternalDto } from '@domain/sales-organization/dto/request/add-delivering-site-internal.dto';
import type { CreateSalesAreaInternalDto } from '@domain/sales-organization/dto/request/create-sales-area-internal.dto';
import type { CreateSalesOrganizationInternalDto } from '@domain/sales-organization/dto/request/create-sales-organization-internal.dto';
import type { UpdateSalesOrganizationInternalDto } from '@domain/sales-organization/dto/request/update-sales-organization-internal.dto';
import { SalesAreaDomainService } from '@domain/sales-organization/services/sales-area.service';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import type { AssignmentWithNames } from '@domain/user-role/repositories/user-role-assignment.repository';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import type { SalesOrganization, Site } from '@/db/schema';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';
import type { SalesAreaSelectQueryDto } from '../dto/request/sales-area-select-query.dto';
import type { SalesOrganizationSelectQueryDto } from '../dto/request/sales-organization-select-query.dto';

@Injectable()
export class SalesOrganizationService {
  constructor(
    private readonly salesOrganizationService: SalesOrganizationDomainService,
    private readonly salesAreaService: SalesAreaDomainService,
    private readonly userRoleService: UserRoleDomainService,
    private readonly catalogService: CatalogDomainService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly structureReferencesService: StructureReferencesGatewayService,
  ) {}

  // Creates a sales organization of a legal entity
  async create(orgId: string, dto: CreateSalesOrganizationInternalDto): Promise<SalesOrganizationDto> {
    return this.salesOrganizationService.create(orgId, dto);
  }

  // Creates a sales area of a sales organization from one of its channels and divisions
  async createSalesArea(id: string, dto: CreateSalesAreaInternalDto): Promise<SalesAreaDto> {
    const salesOrganization = await this.salesOrganizationService.requireExisting(id);
    return this.salesAreaService.create(salesOrganization, dto);
  }

  // Allows a site of any legal entity to ship for one of a sales organization's channels, once the sales org's legal
  // entity can invoice what the site ships
  async addDeliveringSite(
    id: string,
    distributionChannelId: string,
    dto: AddDeliveringSiteInternalDto,
  ): Promise<SuccessResponseDto> {
    const salesOrganization = await this.salesOrganizationService.requireExisting(id);
    const site = await this.salesOrganizationService.requireSiteInOrg(salesOrganization.organizationId, dto.siteId);
    await this.assertInvoicesFor(salesOrganization, site);
    return this.salesOrganizationService.addDeliveringSite(salesOrganization, distributionChannelId, site);
  }

  // Updates a sales organization
  async update(id: string, dto: UpdateSalesOrganizationInternalDto): Promise<SuccessResponseDto> {
    return this.salesOrganizationService.update(id, dto);
  }

  // Marks a sales organization active or inactive
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.salesOrganizationService.setActive(id, isActive);
  }

  // Marks a sales area of a sales organization active or inactive
  async setSalesAreaActive(id: string, areaId: string, isActive: boolean): Promise<SuccessResponseDto> {
    const salesOrganization = await this.salesOrganizationService.requireExisting(id);
    return this.salesAreaService.setActive(salesOrganization, areaId, isActive);
  }

  // Replaces the divisions a sales organization sells
  async setDivisions(id: string, divisionIds: string[]): Promise<SuccessResponseDto> {
    return this.salesOrganizationService.setDivisions(id, divisionIds);
  }

  // Replaces the channels a sales organization sells through
  async setChannels(id: string, distributionChannelIds: string[]): Promise<SuccessResponseDto> {
    return this.salesOrganizationService.setChannels(id, distributionChannelIds);
  }

  // Replaces the sales organization's feature lock deny-list, expanded against the active catalog
  async setFeatureLocks(id: string, dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    const featureLocks = dto.featureLocks ?? null;
    const snapshot = featureLocks ? await this.catalogService.getActiveSnapshot() : null;
    return this.salesOrganizationService.setFeatureLocks(id, featureLocks, snapshot);
  }

  // Reorders the organization's sales organizations
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.salesOrganizationService.reorder(orgId, ids);
  }

  // Returns a single sales organization
  async findById(id: string): Promise<SalesOrganizationDto> {
    return this.salesOrganizationService.findById(id);
  }

  // Returns one sales area of a sales organization
  async findSalesAreaById(id: string, areaId: string): Promise<SalesAreaDto> {
    return this.salesAreaService.findById(id, areaId);
  }

  // Lists the organization's sales organizations
  async findByOrg(orgId: string): Promise<SalesOrganizationDto[]> {
    return this.salesOrganizationService.findByOrg(orgId);
  }

  // Returns sales organizations as select options, optionally of one legal entity
  findForSelect(query: SalesOrganizationSelectQueryDto): Promise<SelectQueryResult> {
    return this.salesOrganizationService.findForSelect(query, query.legalEntityId);
  }

  // Returns active sales areas as select options, optionally of one legal entity
  findSalesAreasForSelect(query: SalesAreaSelectQueryDto): Promise<SelectQueryResult> {
    return this.salesAreaService.findForSelect(query, query.legalEntityId);
  }

  // Lists a sales organization's sales areas
  async listSalesAreas(id: string): Promise<SalesAreaDto[]> {
    await this.salesOrganizationService.requireExisting(id);
    return this.salesAreaService.findBySalesOrg(id);
  }

  // Lists the channels a sales organization sells through
  async listChannels(id: string): Promise<SalesOrganizationChannelDto[]> {
    return this.salesOrganizationService.listChannels(id);
  }

  // Lists the divisions a sales organization sells
  async listDivisions(id: string): Promise<SalesOrganizationDivisionDto[]> {
    return this.salesOrganizationService.listDivisions(id);
  }

  // Lists the sites allowed to ship for a sales organization's channels
  async listDeliveringSites(id: string): Promise<DeliveringSiteDto[]> {
    return this.salesOrganizationService.listDeliveringSites(id);
  }

  // Lists role assignments targeting a sales organization
  async findRoleAssignments(id: string): Promise<AssignmentWithNames[]> {
    await this.salesOrganizationService.requireExisting(id);
    return this.userRoleService.findBySalesOrg(id);
  }

  // Returns the sales organization's stored feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocksResponseDto> {
    return { featureLocks: await this.salesOrganizationService.getFeatureLocks(id) };
  }

  // Deletes a sales organization commerce holds nothing of
  async remove(id: string): Promise<SuccessResponseDto> {
    const salesOrganization = await this.salesOrganizationService.findById(id);
    await this.structureReferencesService.assertNoRecords(
      salesOrganization.organizationId,
      StructureOwnerValues.SALES_ORG,
      id,
      salesOrganization.name,
    );
    return this.salesOrganizationService.remove(id);
  }

  // Deletes a sales area of a sales organization
  async removeSalesArea(id: string, areaId: string): Promise<SuccessResponseDto> {
    const salesOrganization = await this.salesOrganizationService.requireExisting(id);
    return this.salesAreaService.remove(salesOrganization, areaId);
  }

  // Stops a site shipping for one of a sales organization's channels
  async removeDeliveringSite(id: string, distributionChannelId: string, siteId: string): Promise<SuccessResponseDto> {
    const salesOrganization = await this.salesOrganizationService.requireExisting(id);
    return this.salesOrganizationService.removeDeliveringSite(salesOrganization, distributionChannelId, siteId);
  }

  // Refuses a site the sales org's legal entity can't invoice for: while the legal entity holds active tax
  // registrations, one of them must cover the site's region (a registration with no region covers the country)
  private async assertInvoicesFor(salesOrganization: SalesOrganization, site: Site): Promise<void> {
    const registrations = (
      await this.legalEntityPartiesService.listRegistrations(salesOrganization.legalEntityId)
    ).filter((registration) => registration.isActive);
    if (registrations.length === 0) return;
    const covers = registrations.some(
      (registration) => registration.jurisdictionName === null || registration.jurisdictionName === site.address.region,
    );
    if (!covers) {
      throw new BadRequestException({
        label: 'No Registration In Region',
        detail: `"${salesOrganization.name}" sells for a legal entity with no tax registration in ${site.address.region ?? "the site's region"}, so it can't invoice what "${site.name}" ships. Register the legal entity there first.`,
        errors: [{ field: 'siteId', message: 'Outside the legal entity’s registrations' }],
      });
    }
  }
}
