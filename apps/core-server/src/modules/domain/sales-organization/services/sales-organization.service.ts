import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import type { FeatureLocks, VersionSnapshot } from '@vritti/platform/licensing';
import { AUTH_STATUS_EVENTS, SalesOrgUpdatedEvent } from '@/common/events/auth-status.events';
import { SalesOrgContextCacheService } from '@/context/sales-org-context/sales-org-context-cache.service';
import type { SalesOrganization, Site } from '@/db/schema';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { normalizeLocks } from '@/rbac/permission-dependencies';
import { sequentialSortOrders } from '@/utils/sort-order';
import { DeliveringSiteDto } from '../dto/entity/delivering-site.dto';
import { SalesOrganizationDto } from '../dto/entity/sales-organization.dto';
import { SalesOrganizationChannelDto } from '../dto/entity/sales-organization-channel.dto';
import { SalesOrganizationDivisionDto } from '../dto/entity/sales-organization-division.dto';
import type { CreateSalesOrganizationInternalDto } from '../dto/request/create-sales-organization-internal.dto';
import type { UpdateSalesOrganizationInternalDto } from '../dto/request/update-sales-organization-internal.dto';
import { SalesAreaDomainRepository } from '../repositories/sales-area.repository';
import { SalesOrganizationDomainRepository } from '../repositories/sales-organization.repository';
import { SalesOrganizationChannelDomainRepository } from '../repositories/sales-organization-channel.repository';
import { SalesOrganizationDivisionDomainRepository } from '../repositories/sales-organization-division.repository';

@Injectable()
export class SalesOrganizationDomainService {
  private readonly logger = new Logger(SalesOrganizationDomainService.name);

  constructor(
    private readonly salesOrganizationRepository: SalesOrganizationDomainRepository,
    private readonly divisionRepository: SalesOrganizationDivisionDomainRepository,
    private readonly channelRepository: SalesOrganizationChannelDomainRepository,
    private readonly salesAreaRepository: SalesAreaDomainRepository,
    private readonly contextCache: SalesOrgContextCacheService,
    private readonly ownerNameCache: OwnerNameCacheService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Creates a sales organization of a legal entity; its channels, divisions and sales areas are switched on afterwards
  async create(orgId: string, dto: CreateSalesOrganizationInternalDto): Promise<SalesOrganizationDto> {
    const legalEntity = await this.salesOrganizationRepository.findLegalEntityInOrg(orgId, dto.legalEntityId);
    if (!legalEntity) {
      throw new BadRequestException({
        label: 'Invalid Legal Entity',
        detail: 'The legal entity does not exist or belongs to a different organization.',
        errors: [{ field: 'legalEntityId', message: 'Unknown legal entity' }],
      });
    }
    await this.assertCodeFree(orgId, dto.code);
    const created = await this.salesOrganizationRepository.create({
      organizationId: orgId,
      legalEntityId: dto.legalEntityId,
      name: dto.name,
      code: dto.code,
      sortOrder: await this.salesOrganizationRepository.nextSortOrder(orgId),
    });

    this.logger.log(`Created sales organization "${dto.name}" (${created.id}) of legal entity ${dto.legalEntityId}`);
    await this.announceChange(created.id, orgId);
    return SalesOrganizationDto.from({
      ...created,
      legalEntityName: legalEntity.name,
      salesAreaCount: 0,
      deliveringSiteCount: 0,
      internalSupplySiteCount: 0,
    });
  }

  // Allows a site of the organization to ship for one of the sales organization's channels; the caller has checked the
  // sales org's legal entity may invoice what the site ships
  async addDeliveringSite(
    salesOrganization: SalesOrganization,
    distributionChannelId: string,
    site: Site,
  ): Promise<SuccessResponseDto> {
    await this.requireChannel(salesOrganization, distributionChannelId);
    const existing = await this.channelRepository.findDeliveringSite(
      salesOrganization.id,
      distributionChannelId,
      site.id,
    );
    if (existing) {
      throw new ConflictException({
        label: 'Site Already Added',
        detail: `"${site.name}" already ships for this channel of "${salesOrganization.name}".`,
        errors: [{ field: 'siteId', message: 'Already added' }],
      });
    }
    await this.channelRepository.addDeliveringSite({
      organizationId: salesOrganization.organizationId,
      salesOrganizationId: salesOrganization.id,
      distributionChannelId,
      siteId: site.id,
    });
    this.logger.log(
      `Site ${site.id} ships for channel ${distributionChannelId} of sales organization ${salesOrganization.id}`,
    );
    await this.announceChange(salesOrganization.id, salesOrganization.organizationId);
    return { success: true, message: `"${site.name}" now ships for "${salesOrganization.name}".` };
  }

  // Updates a sales organization's name or code; its legal entity is fixed
  async update(id: string, dto: UpdateSalesOrganizationInternalDto): Promise<SuccessResponseDto> {
    const salesOrganization = await this.requireExisting(id);
    if (dto.code && dto.code !== salesOrganization.code) {
      await this.assertCodeFree(salesOrganization.organizationId, dto.code);
    }

    await this.salesOrganizationRepository.update(id, {
      ...(dto.name && { name: dto.name }),
      ...(dto.code && { code: dto.code }),
      updatedAt: new Date(),
    });

    if (dto.name && dto.name !== salesOrganization.name) await this.ownerNameCache.invalidate('salesOrg', id);
    this.logger.log(`Updated sales organization ${id}`);
    await this.announceChange(id, salesOrganization.organizationId);
    return { success: true, message: `Sales organization "${dto.name ?? salesOrganization.name}" updated.` };
  }

  // Marks a sales organization active or inactive
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const salesOrganization = await this.requireExisting(id);
    await this.salesOrganizationRepository.update(id, { isActive, updatedAt: new Date() });
    this.logger.log(`Set sales organization ${id} ${isActive ? 'active' : 'inactive'}`);
    await this.announceChange(id, salesOrganization.organizationId);
    return {
      success: true,
      message: `Sales organization "${salesOrganization.name}" ${isActive ? 'activated' : 'deactivated'}.`,
    };
  }

  // Replaces the divisions a sales organization sells
  async setDivisions(id: string, divisionIds: string[]): Promise<SuccessResponseDto> {
    const salesOrganization = await this.requireExisting(id);
    const found = await this.divisionRepository.findDivisions(salesOrganization.organizationId, divisionIds);
    if (found.length !== divisionIds.length) {
      throw new BadRequestException({
        label: 'Invalid Divisions',
        detail: 'One or more divisions do not exist or belong to a different organization.',
        errors: [{ field: 'divisionIds', message: 'Unknown division' }],
      });
    }
    const current = await this.divisionRepository.findBySalesOrg(id);
    for (const division of current.filter((entry) => !divisionIds.includes(entry.divisionId))) {
      const areaCount = await this.salesAreaRepository.countByDivision(id, division.divisionId);
      if (areaCount > 0) {
        throw new ConflictException({
          label: 'Division In Use',
          detail: `"${division.divisionName}" is in ${pluralize('sales area', areaCount, true)} of "${salesOrganization.name}". Delete them first.`,
          errors: [{ field: 'divisionIds', message: `${division.divisionName} has sales areas` }],
        });
      }
    }
    await this.divisionRepository.transaction(() =>
      this.divisionRepository.replace(salesOrganization.organizationId, id, divisionIds),
    );
    this.logger.log(`Set ${pluralize('division', divisionIds.length, true)} for sales organization ${id}`);
    return { success: true, message: `Divisions of "${salesOrganization.name}" updated.` };
  }

  // Replaces the channels a sales organization sells through; a channel with sales areas or delivering sites stays
  async setChannels(id: string, distributionChannelIds: string[]): Promise<SuccessResponseDto> {
    const salesOrganization = await this.requireExisting(id);
    const found = await this.channelRepository.findChannels(salesOrganization.organizationId, distributionChannelIds);
    if (found.length !== distributionChannelIds.length) {
      throw new BadRequestException({
        label: 'Invalid Channels',
        detail: 'One or more channels do not exist or belong to a different organization.',
        errors: [{ field: 'distributionChannelIds', message: 'Unknown channel' }],
      });
    }
    const current = await this.channelRepository.findBySalesOrg(id);
    for (const channel of current.filter((entry) => !distributionChannelIds.includes(entry.distributionChannelId))) {
      const areaCount = await this.salesAreaRepository.countByChannel(id, channel.distributionChannelId);
      const siteCount = await this.channelRepository.countDeliveringSites(id, channel.distributionChannelId);
      if (areaCount > 0 || siteCount > 0) {
        throw new ConflictException({
          label: 'Channel In Use',
          detail: `"${channel.channelName}" has ${pluralize('sales area', areaCount, true)} and ${pluralize('delivering site', siteCount, true)} in "${salesOrganization.name}". Remove them first.`,
          errors: [{ field: 'distributionChannelIds', message: `${channel.channelName} is in use` }],
        });
      }
    }
    await this.channelRepository.transaction(() =>
      this.channelRepository.replace(salesOrganization.organizationId, id, distributionChannelIds),
    );
    this.logger.log(`Set ${pluralize('channel', distributionChannelIds.length, true)} for sales organization ${id}`);
    return { success: true, message: `Channels of "${salesOrganization.name}" updated.` };
  }

  // Replaces the sales organization's feature lock deny-list, expanded against the given catalog snapshot
  async setFeatureLocks(
    id: string,
    featureLocks: FeatureLocks | null,
    snapshot: VersionSnapshot | null,
  ): Promise<SuccessResponseDto> {
    const salesOrganization = await this.requireExisting(id);
    await this.salesOrganizationRepository.update(id, {
      featureLocks: normalizeLocks(featureLocks, snapshot),
      updatedAt: new Date(),
    });
    this.logger.log(
      `Set feature locks for sales organization ${id}: ${featureLocks ? pluralize('feature', Object.keys(featureLocks).length, true) : 'inherit full plan'}`,
    );
    await this.announceChange(id, salesOrganization.organizationId);
    return { success: true, message: `Feature locks of "${salesOrganization.name}" updated.` };
  }

  // Reorders the organization's sales organizations
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    const found = await this.salesOrganizationRepository.findByIds(orgId, ids);
    if (found.length !== ids.length) {
      throw new BadRequestException({
        label: 'Invalid Sales Organizations',
        detail: 'One or more sales organizations do not exist or belong to a different organization.',
      });
    }
    await this.salesOrganizationRepository.setSortOrders(orgId, sequentialSortOrders(ids));
    this.logger.log(`Reordered ${pluralize('sales organization', ids.length, true)} for org ${orgId}`);
    for (const salesOrganization of found) {
      this.eventEmitter.emit(
        AUTH_STATUS_EVENTS.SALES_ORG_UPDATED,
        new SalesOrgUpdatedEvent(salesOrganization.id, orgId),
      );
    }
    return { success: true, message: 'Sales organizations reordered successfully.' };
  }

  // Returns a single sales organization with its legal entity's name and counts
  async findById(id: string): Promise<SalesOrganizationDto> {
    const salesOrganization = await this.salesOrganizationRepository.findDetailById(id);
    if (!salesOrganization) throw new NotFoundException('Sales organization not found.');
    return SalesOrganizationDto.from(salesOrganization);
  }

  // Returns the organization's sales organizations in display order
  async findByOrg(orgId: string): Promise<SalesOrganizationDto[]> {
    const rows = await this.salesOrganizationRepository.findByOrg(orgId);
    return rows.map(SalesOrganizationDto.from);
  }

  // Returns every division assignment of the organization's sales organizations
  findDivisionAssignmentsByOrg(orgId: string): Promise<{ salesOrganizationId: string; divisionId: string }[]> {
    return this.divisionRepository.findByOrg(orgId);
  }

  // Returns every channel assignment of the organization's sales organizations
  findChannelAssignmentsByOrg(
    orgId: string,
  ): Promise<{ salesOrganizationId: string; distributionChannelId: string }[]> {
    return this.channelRepository.findByOrg(orgId);
  }

  // Returns every delivering site of the organization's sales organizations
  findDeliveringSitesByOrg(
    orgId: string,
  ): Promise<{ salesOrganizationId: string; distributionChannelId: string; siteId: string }[]> {
    return this.channelRepository.findDeliveringSitesByOrg(orgId);
  }

  // Returns sales organizations as select options, optionally of one legal entity
  findForSelect(query: SelectOptionsQueryDto, legalEntityId?: string): Promise<SelectQueryResult> {
    return this.salesOrganizationRepository.findForSelectOptions(query, legalEntityId);
  }

  // Lists the divisions a sales organization sells
  async listDivisions(id: string): Promise<SalesOrganizationDivisionDto[]> {
    await this.requireExisting(id);
    const rows = await this.divisionRepository.findBySalesOrg(id);
    return rows.map(SalesOrganizationDivisionDto.from);
  }

  // Lists the channels a sales organization sells through
  async listChannels(id: string): Promise<SalesOrganizationChannelDto[]> {
    await this.requireExisting(id);
    const rows = await this.channelRepository.findBySalesOrg(id);
    return rows.map(SalesOrganizationChannelDto.from);
  }

  // Lists the sites allowed to ship for a sales organization's channels
  async listDeliveringSites(id: string): Promise<DeliveringSiteDto[]> {
    await this.requireExisting(id);
    const rows = await this.channelRepository.findDeliveringSites(id);
    return rows.map(DeliveringSiteDto.from);
  }

  // Loads a site of the organization or fails with a 400 on the site field
  async requireSiteInOrg(orgId: string, siteId: string): Promise<Site> {
    const site = await this.channelRepository.findSiteInOrg(orgId, siteId);
    if (!site) {
      throw new BadRequestException({
        label: 'Invalid Site',
        detail: 'The site does not exist or belongs to a different organization.',
        errors: [{ field: 'siteId', message: 'Unknown site' }],
      });
    }
    return site;
  }

  // Returns the sales organization's feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocks | null> {
    const salesOrganization = await this.requireExisting(id);
    return salesOrganization.featureLocks ?? null;
  }

  // Loads a sales organization or fails with a 404
  async requireExisting(id: string): Promise<SalesOrganization> {
    const salesOrganization = await this.salesOrganizationRepository.findById(id);
    if (!salesOrganization) throw new NotFoundException('Sales organization not found.');
    return salesOrganization;
  }

  // Deletes a sales organization no role assignment targets and no site supplies other sites through; its sales areas, channels and
  // delivering sites go with it
  async remove(id: string): Promise<SuccessResponseDto> {
    const salesOrganization = await this.salesOrganizationRepository.findDetailById(id);
    if (!salesOrganization) throw new NotFoundException('Sales organization not found.');

    const assignmentCount = await this.salesOrganizationRepository.countRoleAssignments(id);
    if (assignmentCount > 0) {
      throw new ConflictException({
        label: 'Cannot Delete',
        detail: `"${salesOrganization.name}" has ${pluralize('role assignment', assignmentCount, true)}. Remove them first.`,
      });
    }
    if (salesOrganization.internalSupplySiteCount > 0) {
      throw new ConflictException({
        label: 'Cannot Delete',
        detail: `${pluralize('site', salesOrganization.internalSupplySiteCount, true)} supply other sites through "${salesOrganization.name}". Give them another internal supply sales area first.`,
      });
    }

    await this.salesOrganizationRepository.delete(id);
    await this.ownerNameCache.invalidate('salesOrg', id);
    this.logger.log(`Deleted sales organization "${salesOrganization.name}" (${id})`);
    await this.announceChange(id, salesOrganization.organizationId);
    return { success: true, message: `Sales organization "${salesOrganization.name}" deleted.` };
  }

  // Stops a site shipping for one of the sales organization's channels
  async removeDeliveringSite(
    salesOrganization: SalesOrganization,
    distributionChannelId: string,
    siteId: string,
  ): Promise<SuccessResponseDto> {
    const link = await this.channelRepository.findDeliveringSite(salesOrganization.id, distributionChannelId, siteId);
    if (!link) throw new NotFoundException('The site does not ship for this channel of the sales organization.');
    await this.channelRepository.removeDeliveringSite(link.id);
    this.logger.log(`Site ${siteId} no longer ships for channel ${distributionChannelId} of ${salesOrganization.id}`);
    await this.announceChange(salesOrganization.id, salesOrganization.organizationId);
    return { success: true, message: `Site removed from "${salesOrganization.name}".` };
  }

  // Refuses a channel the sales organization doesn't sell through
  private async requireChannel(salesOrganization: SalesOrganization, distributionChannelId: string): Promise<void> {
    if (await this.channelRepository.sellsThrough(salesOrganization.id, distributionChannelId)) return;
    throw new BadRequestException({
      label: 'Channel Not Switched On',
      detail: `"${salesOrganization.name}" doesn't sell through this channel. Switch it on first.`,
      errors: [{ field: 'distributionChannelId', message: 'Not a channel of the sales organization' }],
    });
  }

  // Rejects a code another sales organization of the organization already uses
  private async assertCodeFree(orgId: string, code: string): Promise<void> {
    const existing = await this.salesOrganizationRepository.findByOrgAndCode(orgId, code);
    if (existing) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A sales organization with code "${code}" already exists in this organization.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }
  }

  // Drops the cached sales-org contexts and re-pushes auth state after a change
  private async announceChange(id: string, orgId: string): Promise<void> {
    await this.contextCache.invalidateAll();
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.SALES_ORG_UPDATED, new SalesOrgUpdatedEvent(id, orgId));
  }
}
