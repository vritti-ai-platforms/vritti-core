import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import type { FeatureLocks, VersionSnapshot } from '@vritti/platform/licensing';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { AUTH_STATUS_EVENTS, PurchasingOrgUpdatedEvent } from '@/common/events/auth-status.events';
import { PurchasingOrgContextCacheService } from '@/context/purchasing-org-context/purchasing-org-context-cache.service';
import type { PurchasingOrganization } from '@/db/schema';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { normalizeLocks } from '@/rbac/permission-dependencies';
import { sequentialSortOrders } from '@/utils/sort-order';
import { PurchasingOrganizationDto } from '../dto/entity/purchasing-organization.dto';
import { PurchasingOrganizationMembershipDto } from '../dto/entity/purchasing-organization-membership.dto';
import { PurchasingOrganizationSiteDto } from '../dto/entity/purchasing-organization-site.dto';
import type { AddPurchasingOrganizationSiteInternalDto } from '../dto/request/add-purchasing-organization-site-internal.dto';
import type { CreatePurchasingOrganizationInternalDto } from '../dto/request/create-purchasing-organization-internal.dto';
import type { UpdatePurchasingOrganizationInternalDto } from '../dto/request/update-purchasing-organization-internal.dto';
import { PurchasingOrganizationDomainRepository } from '../repositories/purchasing-organization.repository';
import { PurchasingOrganizationSiteDomainRepository } from '../repositories/purchasing-organization-site.repository';

@Injectable()
export class PurchasingOrganizationDomainService {
  private readonly logger = new Logger(PurchasingOrganizationDomainService.name);

  constructor(
    private readonly purchasingOrganizationRepository: PurchasingOrganizationDomainRepository,
    private readonly purchasingOrganizationSiteRepository: PurchasingOrganizationSiteDomainRepository,
    private readonly contextCache: PurchasingOrgContextCacheService,
    private readonly ownerNameCache: OwnerNameCacheService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Creates a purchasing organization
  async create(orgId: string, dto: CreatePurchasingOrganizationInternalDto): Promise<PurchasingOrganizationDto> {
    await this.assertCodeFree(orgId, dto.code);

    const created = await this.purchasingOrganizationRepository.create({
      organizationId: orgId,
      name: dto.name,
      code: dto.code,
      sortOrder: dto.sortOrder ?? (await this.purchasingOrganizationRepository.nextSortOrder(orgId)),
    });

    this.logger.log(`Created purchasing organization "${dto.name}" (${created.id}) for org ${orgId}`);
    await this.announceChange(created.id, orgId);
    return PurchasingOrganizationDto.from({ ...created, siteCount: 0 });
  }

  // Adds a site of the organization; it becomes the site's standard purchasing organization when asked or when the
  // site has none yet, taking the flag from the previous standard one
  async addSite(id: string, dto: AddPurchasingOrganizationSiteInternalDto): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.requireExisting(id);

    const site = await this.purchasingOrganizationSiteRepository.findSiteInOrg(
      purchasingOrganization.organizationId,
      dto.siteId,
    );
    if (!site) {
      throw new BadRequestException({
        label: 'Invalid Site',
        detail: 'The site does not exist or belongs to a different organization.',
        errors: [{ field: 'siteId', message: 'Unknown site' }],
      });
    }

    const existing = await this.purchasingOrganizationSiteRepository.findMembership(id, dto.siteId);
    if (existing) {
      throw new ConflictException({
        label: 'Site Already Added',
        detail: `"${site.name}" is already a site of "${purchasingOrganization.name}".`,
        errors: [{ field: 'siteId', message: 'Already added' }],
      });
    }

    const currentStandard = await this.purchasingOrganizationSiteRepository.findStandardForSite(dto.siteId);
    const isStandard = dto.isStandard === true || !currentStandard;

    await this.purchasingOrganizationSiteRepository.transaction(async () => {
      if (isStandard && currentStandard) {
        await this.purchasingOrganizationSiteRepository.update(currentStandard.id, { isStandard: false });
      }
      await this.purchasingOrganizationSiteRepository.create({
        organizationId: purchasingOrganization.organizationId,
        purchasingOrganizationId: id,
        siteId: dto.siteId,
        isStandard,
      });
    });

    this.logger.log(`Added site ${dto.siteId} to purchasing organization ${id}${isStandard ? ' as standard' : ''}`);
    await this.announceChange(id, purchasingOrganization.organizationId);
    return { success: true, message: `"${site.name}" added to "${purchasingOrganization.name}".` };
  }

  // Updates a purchasing organization's name, code, currency or active flag
  async update(id: string, dto: UpdatePurchasingOrganizationInternalDto): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.requireExisting(id);

    if (dto.code && dto.code !== purchasingOrganization.code) {
      await this.assertCodeFree(purchasingOrganization.organizationId, dto.code);
    }

    await this.purchasingOrganizationRepository.update(id, {
      ...(dto.name && { name: dto.name }),
      ...(dto.code && { code: dto.code }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      updatedAt: new Date(),
    });

    if (dto.name && dto.name !== purchasingOrganization.name) {
      await this.ownerNameCache.invalidate('purchasingOrg', id);
    }
    if (dto.code && dto.code !== purchasingOrganization.code) {
      await this.ownerNameCache.invalidate('purchasingOrgCode', id);
    }

    this.logger.log(`Updated purchasing organization ${id}`);
    await this.announceChange(id, purchasingOrganization.organizationId);
    return { success: true, message: `Purchasing organization "${dto.name ?? purchasingOrganization.name}" updated.` };
  }

  // Makes this purchasing organization the site's standard one, moving the flag from the previous standard one
  async setStandard(id: string, siteId: string): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.requireExisting(id);
    const membership = await this.purchasingOrganizationSiteRepository.findMembership(id, siteId);
    if (!membership) throw new NotFoundException('The site is not a site of this purchasing organization.');

    if (membership.isStandard) {
      return { success: true, message: `"${purchasingOrganization.name}" is already standard for this site.` };
    }

    const currentStandard = await this.purchasingOrganizationSiteRepository.findStandardForSite(siteId);

    await this.purchasingOrganizationSiteRepository.transaction(async () => {
      if (currentStandard) {
        await this.purchasingOrganizationSiteRepository.update(currentStandard.id, { isStandard: false });
      }
      await this.purchasingOrganizationSiteRepository.update(membership.id, { isStandard: true });
    });

    this.logger.log(`Made purchasing organization ${id} standard for site ${siteId}`);
    await this.announceChange(id, purchasingOrganization.organizationId);
    return { success: true, message: `"${purchasingOrganization.name}" is now standard for this site.` };
  }

  // Replaces the purchasing organization's feature lock deny-list, expanded against the given catalog snapshot
  async setFeatureLocks(
    id: string,
    featureLocks: FeatureLocks | null,
    snapshot: VersionSnapshot | null,
  ): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.requireExisting(id);

    await this.purchasingOrganizationRepository.update(id, {
      featureLocks: normalizeLocks(featureLocks, snapshot),
      updatedAt: new Date(),
    });

    this.logger.log(
      `Set feature locks for purchasing organization ${id}: ${featureLocks ? pluralize('feature', Object.keys(featureLocks).length, true) : 'inherit full plan'}`,
    );
    await this.announceChange(id, purchasingOrganization.organizationId);
    return { success: true, message: `Feature locks of "${purchasingOrganization.name}" updated.` };
  }

  // Reorders the organization's purchasing organizations
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    const purchasingOrganizations = await this.purchasingOrganizationRepository.findByIds(orgId, ids);
    if (purchasingOrganizations.length !== ids.length) {
      throw new BadRequestException({
        label: 'Invalid Purchasing Organizations',
        detail: 'One or more purchasing organizations do not exist or belong to a different organization.',
      });
    }

    await this.purchasingOrganizationRepository.setSortOrders(orgId, sequentialSortOrders(ids));

    this.logger.log(`Reordered ${pluralize('purchasing organization', ids.length, true)} for org ${orgId}`);
    for (const purchasingOrganization of purchasingOrganizations) {
      this.eventEmitter.emit(
        AUTH_STATUS_EVENTS.PURCHASING_ORG_UPDATED,
        new PurchasingOrgUpdatedEvent(purchasingOrganization.id, orgId),
      );
    }
    return { success: true, message: 'Purchasing organizations reordered successfully.' };
  }

  // Returns a single purchasing organization with its site count
  async findById(id: string): Promise<PurchasingOrganizationDto> {
    const purchasingOrganization = await this.purchasingOrganizationRepository.findDetailById(id);
    if (!purchasingOrganization) throw new NotFoundException('Purchasing organization not found.');
    return PurchasingOrganizationDto.from(purchasingOrganization);
  }

  // Returns the organization's purchasing organizations in display order
  async findByOrg(orgId: string): Promise<PurchasingOrganizationDto[]> {
    const rows = await this.purchasingOrganizationRepository.findByOrg(orgId);
    return rows.map(PurchasingOrganizationDto.from);
  }

  // Returns every site membership of the organization's purchasing organizations
  async findMembershipsByOrg(orgId: string): Promise<PurchasingOrganizationMembershipDto[]> {
    const rows = await this.purchasingOrganizationSiteRepository.findByOrg(orgId);
    return rows.map(PurchasingOrganizationMembershipDto.from);
  }

  // Returns purchasing organizations as select options; with ids only those
  findForSelect(query: SelectOptionsQueryDto, ids?: string[]): Promise<SelectQueryResult> {
    return this.purchasingOrganizationRepository.findForSelectOptions(query, ids);
  }

  // Lists the purchasing organization's sites with their legal entities
  async listSites(id: string): Promise<PurchasingOrganizationSiteDto[]> {
    await this.requireExisting(id);
    const rows = await this.purchasingOrganizationSiteRepository.findByPurchasingOrg(id);
    return rows.map(PurchasingOrganizationSiteDto.from);
  }

  // Returns the purchasing organization's feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocks | null> {
    const purchasingOrganization = await this.requireExisting(id);
    return purchasingOrganization.featureLocks ?? null;
  }

  // Returns the workspace context of every site of a purchasing organization
  findSiteContexts(id: string): Promise<NatsSiteContext[]> {
    return this.purchasingOrganizationSiteRepository.findSiteContexts(id);
  }

  // Returns the ids of the purchasing organizations serving any of the given sites
  findIdsForSites(siteIds: string[]): Promise<string[]> {
    return this.purchasingOrganizationSiteRepository.findIdsForSites(siteIds);
  }

  // Deletes a purchasing organization no role assignment targets; its site memberships go with it
  async remove(id: string): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.requireExisting(id);

    const assignmentCount = await this.purchasingOrganizationRepository.countRoleAssignments(id);
    if (assignmentCount > 0) {
      throw new ConflictException({
        label: 'Cannot Delete',
        detail: `"${purchasingOrganization.name}" has ${pluralize('role assignment', assignmentCount, true)}. Remove them first.`,
      });
    }

    await this.purchasingOrganizationRepository.delete(id);
    await this.ownerNameCache.invalidate('purchasingOrg', id);
    await this.ownerNameCache.invalidate('purchasingOrgCode', id);

    this.logger.log(`Deleted purchasing organization "${purchasingOrganization.name}" (${id})`);
    await this.announceChange(id, purchasingOrganization.organizationId);
    return { success: true, message: `Purchasing organization "${purchasingOrganization.name}" deleted.` };
  }

  // Removes a site; the site's standard membership stays while the site belongs to other purchasing organizations
  async removeSite(id: string, siteId: string): Promise<SuccessResponseDto> {
    const purchasingOrganization = await this.requireExisting(id);
    const membership = await this.purchasingOrganizationSiteRepository.findMembership(id, siteId);
    if (!membership) throw new NotFoundException('The site is not a site of this purchasing organization.');

    if (membership.isStandard) {
      const otherCount = await this.purchasingOrganizationSiteRepository.countOtherMemberships(siteId, id);
      if (otherCount > 0) {
        throw new ConflictException({
          label: 'Standard Purchasing Organization',
          detail: `"${purchasingOrganization.name}" is this site's standard purchasing organization. Make another purchasing organization standard for this site first.`,
        });
      }
    }

    await this.purchasingOrganizationSiteRepository.delete(membership.id);

    this.logger.log(`Removed site ${siteId} from purchasing organization ${id}`);
    await this.announceChange(id, purchasingOrganization.organizationId);
    return { success: true, message: `Site removed from "${purchasingOrganization.name}".` };
  }

  // Loads a purchasing organization or fails with a 404
  private async requireExisting(id: string): Promise<PurchasingOrganization> {
    const purchasingOrganization = await this.purchasingOrganizationRepository.findById(id);
    if (!purchasingOrganization) throw new NotFoundException('Purchasing organization not found.');
    return purchasingOrganization;
  }

  // Rejects a code another purchasing organization of the organization already uses
  private async assertCodeFree(orgId: string, code: string): Promise<void> {
    const existing = await this.purchasingOrganizationRepository.findByOrgAndCode(orgId, code);
    if (existing) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A purchasing organization with code "${code}" already exists in this organization.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }
  }

  // Drops the cached purchasing contexts and re-pushes auth state after a change
  private async announceChange(id: string, orgId: string): Promise<void> {
    await this.contextCache.invalidateAll();
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.PURCHASING_ORG_UPDATED, new PurchasingOrgUpdatedEvent(id, orgId));
  }
}
