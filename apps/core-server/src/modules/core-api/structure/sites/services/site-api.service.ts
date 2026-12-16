import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import type { SiteDto } from '@domain/site/dto/entity/site.dto';
import type { CreateSiteInternalDto } from '@domain/site/dto/request/create-site-internal.dto';
import type { UpdateSiteInternalDto } from '@domain/site/dto/request/update-site-internal.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable, Logger } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import type { UserRoleAssignment } from '@/db/schema';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { SiteSelectQueryDto } from '../dto/request/site-select-query.dto';

@Injectable()
export class SiteService {
  private readonly logger = new Logger(SiteService.name);

  constructor(
    private readonly siteService: SiteDomainService,
    private readonly userRoleService: UserRoleDomainService,
    private readonly structureReferencesService: StructureReferencesGatewayService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
  ) {}

  // Creates a new site
  async create(orgId: string, dto: CreateSiteInternalDto): Promise<SiteDto> {
    return this.siteService.create(orgId, dto);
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

  // Replaces the site's feature lock deny-list
  async setFeatureLocks(id: string, dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    return this.siteService.setFeatureLocks(id, dto.featureLocks ?? null);
  }

  // Reorders a batch of sites within a legal entity
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.siteService.reorder(orgId, ids);
  }

  // Updates a site
  async update(id: string, dto: UpdateSiteInternalDto): Promise<SuccessResponseDto> {
    return this.siteService.update(id, dto);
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
}
