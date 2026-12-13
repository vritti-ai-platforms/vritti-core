import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import { type WorkspaceFeatureLocks } from '@vritti/platform/licensing';
import { AUTH_STATUS_EVENTS, SiteUpdatedEvent } from '@/common/events/auth-status.events';
import { type LegalEntity, type Site, type SiteMetadata, type SiteType, sites } from '@/db/schema';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { PurchasingOrgContextCacheService } from '@/purchasing-org-context/purchasing-org-context-cache.service';
import { normalizeLocks } from '@/rbac/permission-dependencies';
import { PermissionSetCacheService } from '@/rbac/services/permission-set-cache.service';
import { SiteContextCacheService } from '@/site-context/site-context-cache.service';
import { sequentialSortOrders } from '@/utils/sort-order';
import type { AppSiteRow } from '../dto/entity/app-site.dto';
import { SiteDto } from '../dto/entity/site.dto';
import type { CreateSiteInternalDto } from '../dto/request/create-site-internal.dto';
import type { UpdateSiteInternalDto } from '../dto/request/update-site-internal.dto';
import { SiteDomainRepository, type SiteIdScope } from '../repositories/site.repository';

@Injectable()
export class SiteDomainService {
  private readonly logger = new Logger(SiteDomainService.name);

  private static readonly TABLE_FIELD_MAP: FieldMap = {
    name: { column: sites.name, type: 'string' },
    code: { column: sites.code, type: 'string' },
  };

  constructor(
    private readonly siteRepository: SiteDomainRepository,
    private readonly siteContextCache: SiteContextCacheService,
    private readonly permissionSetCache: PermissionSetCacheService,
    private readonly eventEmitter: EventEmitter2,
    private readonly catalogService: CatalogDomainService,
    private readonly ownerNameCache: OwnerNameCacheService,
    private readonly purchasingOrgContextCache: PurchasingOrgContextCacheService,
  ) {}

  // Creates a site after validating its links
  async create(orgId: string, dto: CreateSiteInternalDto): Promise<SiteDto> {
    const code = dto.code;
    const existing = await this.siteRepository.findByOrgAndCode(orgId, code);
    if (existing) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A site with code "${code}" already exists in this organization.`,
      });
    }

    if (dto.groupId) await this.validateGroup(orgId, dto.groupId);

    await this.validateEntityLinks(orgId, {
      legalEntityId: dto.legalEntityId,
      registrationId: dto.registrationId ?? null,
    });

    const site = await this.siteRepository.create({
      organizationId: orgId,
      name: dto.name,
      code,
      type: dto.type as SiteType,
      groupId: dto.groupId ?? null,
      timezone: dto.timezone,
      legalEntityId: dto.legalEntityId,
      registrationId: dto.registrationId ?? null,
      metadata: dto.metadata as SiteMetadata,
      sortOrder: dto.sortOrder ?? (await this.siteRepository.nextSortOrder(orgId, dto.legalEntityId)),
    });

    await this.purchasingOrgContextCache.invalidateAll();
    this.logger.log(`Created site "${dto.name}" (${site.id})`);
    return SiteDto.from(site);
  }

  // Returns a flat list of sites for an organization
  async findByOrg(orgId: string): Promise<SiteDto[]> {
    return this.toDtos(await this.siteRepository.findByOrg(orgId));
  }

  // Returns an organization's sites among the given ids
  async findByIds(orgId: string, ids: string[]): Promise<SiteDto[]> {
    return this.toDtos(await this.siteRepository.findByIds(orgId, ids));
  }

  // Returns a legal entity's sites in their display order
  async findByLegalEntityOrdered(orgId: string, legalEntityId: string): Promise<SiteDto[]> {
    return this.toDtos(await this.siteRepository.siblingsOrdered(orgId, legalEntityId));
  }

  // A legal entity's sites for a data table: searched by name or code, sorted and paged, kept to the scope's sites
  async findForTable(
    orgId: string,
    legalEntityId: string,
    state: TableState,
    scope: SiteIdScope = {},
  ): Promise<{ result: SiteDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, SiteDomainService.TABLE_FIELD_MAP);
    const { result, count } = await this.siteRepository.findForTable(orgId, legalEntityId, scope, {
      where: FilterProcessor.buildSearch(state.search, SiteDomainService.TABLE_FIELD_MAP),
      orderBy,
      limit,
      offset,
    });
    return { result: await this.toDtos(result), count };
  }

  // Returns the sites an organization can sell from, each carrying its legal entity's currency
  findForAppByOrg(orgId: string): Promise<AppSiteRow[]> {
    return this.siteRepository.findForAppByOrg(orgId);
  }

  // Counts the sites trading under a registration
  countByRegistration(registrationId: string): Promise<number> {
    return this.siteRepository.countByRegistration(registrationId);
  }

  // Returns an organization's active sites as select options, optionally within one legal entity
  findForSelect(orgId: string, query: SelectOptionsQueryDto & { legalEntityId?: string }): Promise<SelectQueryResult> {
    return this.siteRepository.findForOrgSelectOptions(orgId, query);
  }

  // Returns a legal entity's active sites as select options, kept to the scope's sites and without its excluded ones;
  // none without an entity
  findForLegalEntitySelect(
    legalEntityId: string | undefined,
    query: SelectOptionsQueryDto,
    scope?: SiteIdScope,
  ): Promise<SelectQueryResult> {
    if (!legalEntityId) return Promise.resolve({ options: [], hasMore: false, totalCount: 0 });
    return this.siteRepository.findForSelectOptions(legalEntityId, query, scope);
  }

  // A purchasing organization's active sites as select options — the given ones of it
  findForPurchasingOrgSelect(siteIds: string[], query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.siteRepository.findForSelectOptions(null, query, { siteIds });
  }

  // The site types this organization actually has — the options behind a type filter
  findTypesForSelect(orgId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.siteRepository.findTypesForSelect(orgId, query);
  }

  // Returns a single site by ID
  async findById(id: string): Promise<SiteDto> {
    const site = await this.siteRepository.findById(id);
    if (!site) throw new NotFoundException('Site not found.');
    const [dto] = await this.toDtos([site]);
    return dto;
  }

  // Updates a site after revalidating its links
  async update(id: string, dto: UpdateSiteInternalDto): Promise<SuccessResponseDto> {
    const site = await this.siteRepository.findById(id);
    if (!site) throw new NotFoundException('Site not found.');

    const code = dto.code;
    if (code && code !== site.code) {
      const existing = await this.siteRepository.findByOrgAndCode(site.organizationId, code);
      if (existing) {
        throw new ConflictException({
          label: 'Duplicate Code',
          detail: `A site with code "${code}" already exists in this organization.`,
        });
      }
    }

    if (dto.groupId) await this.validateGroup(site.organizationId, dto.groupId);

    const effectiveLegalEntityId = dto.legalEntityId !== undefined ? dto.legalEntityId : site.legalEntityId;

    const legalEntityChanged = dto.legalEntityId !== undefined && dto.legalEntityId !== site.legalEntityId;
    const effectiveRegistrationId =
      dto.registrationId !== undefined ? dto.registrationId : legalEntityChanged ? null : site.registrationId;

    if (dto.legalEntityId !== undefined || dto.registrationId !== undefined) {
      await this.validateEntityLinks(site.organizationId, {
        legalEntityId: effectiveLegalEntityId,
        registrationId: effectiveRegistrationId,
      });
    }

    const effectiveSortOrder =
      dto.sortOrder !== undefined
        ? dto.sortOrder
        : legalEntityChanged
          ? await this.siteRepository.nextSortOrder(site.organizationId, effectiveLegalEntityId)
          : undefined;

    const codMaxAmount =
      dto.codMaxAmount == null ? dto.codMaxAmount : await this.codLimitOf(dto.codMaxAmount, effectiveLegalEntityId);

    await this.siteRepository.update(id, {
      ...(dto.name && { name: dto.name }),
      ...(code !== undefined && { code }),
      ...(dto.type && { type: dto.type as SiteType }),
      ...(dto.groupId !== undefined && { groupId: dto.groupId }),
      ...(dto.timezone !== undefined && { timezone: dto.timezone }),
      ...(dto.legalEntityId !== undefined && { legalEntityId: dto.legalEntityId }),
      ...((dto.registrationId !== undefined || effectiveRegistrationId !== site.registrationId) && {
        registrationId: effectiveRegistrationId,
      }),
      ...(dto.metadata !== undefined && { metadata: dto.metadata as SiteMetadata }),
      ...(dto.codEnabled !== undefined && { codEnabled: dto.codEnabled }),
      ...(codMaxAmount !== undefined && { codMaxAmount }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      ...(effectiveSortOrder !== undefined && { sortOrder: effectiveSortOrder }),
      updatedAt: new Date(),
    });

    if (legalEntityChanged) await this.compactSiblings(site.organizationId, site.legalEntityId);

    await this.siteContextCache.invalidate(id);
    await this.purchasingOrgContextCache.invalidateAll();
    if (dto.name) await this.ownerNameCache.invalidate('site', id);
    if (code !== undefined) await this.ownerNameCache.invalidate('siteCode', id);
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.SITE_UPDATED, new SiteUpdatedEvent(id));

    this.logger.log(`Updated site ${id}`);
    return { success: true, message: 'Site updated successfully.' };
  }

  // Reorders sites within a legal entity
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    const sites = await this.siteRepository.findByIds(orgId, ids);
    if (sites.length !== ids.length) {
      throw new BadRequestException({
        label: 'Invalid Sites',
        detail: 'One or more sites do not exist or belong to a different organization.',
      });
    }

    await this.siteRepository.setSortOrders(sequentialSortOrders(ids));

    this.logger.log(`Reordered ${pluralize('site', ids.length, true)} for org ${orgId}`);
    for (const site of sites) {
      await this.siteContextCache.invalidate(site.id);
      this.eventEmitter.emit(AUTH_STATUS_EVENTS.SITE_UPDATED, new SiteUpdatedEvent(site.id));
    }
    return { success: true, message: 'Sites reordered successfully.' };
  }

  // Replaces the site's feature lock deny-list
  async setFeatureLocks(id: string, featureLocks: WorkspaceFeatureLocks | null): Promise<SuccessResponseDto> {
    const site = await this.siteRepository.findById(id);
    if (!site) throw new NotFoundException('Site not found.');

    const snapshot = featureLocks ? await this.catalogService.getActiveSnapshot() : null;
    const expanded = normalizeLocks(featureLocks, snapshot);

    await this.siteRepository.update(id, { featureLocks: expanded, updatedAt: new Date() });

    await this.siteContextCache.invalidate(id);
    await this.permissionSetCache.invalidateBySite(id);
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.SITE_UPDATED, new SiteUpdatedEvent(id));

    this.logger.log(
      `Set feature locks for site ${id}: ${featureLocks ? pluralize('feature', Object.keys(featureLocks).length, true) : 'inherit full plan'}`,
    );
    return { success: true, message: 'Site feature locks updated successfully.' };
  }

  // Deletes a site
  async remove(id: string): Promise<SuccessResponseDto> {
    const site = await this.siteRepository.findById(id);
    if (!site) throw new NotFoundException('Site not found.');

    const { organizationId, legalEntityId } = site;
    await this.siteRepository.delete(id);

    await this.compactSiblings(organizationId, legalEntityId);

    await this.siteContextCache.invalidate(id);
    await this.purchasingOrgContextCache.invalidateAll();
    this.logger.log(`Deleted site "${site.name}" (${id})`);
    return { success: true, message: 'Site deleted successfully.' };
  }

  // Shapes sites for the API, reading a legal entity's currency only for a site that holds a COD limit
  private async toDtos(rows: Site[]): Promise<SiteDto[]> {
    const currencies = new Map<string, string>();
    for (const row of rows) {
      if (row.codMaxAmount === null || currencies.has(row.legalEntityId)) continue;
      const legalEntity = await this.siteRepository.findLegalEntityById(row.legalEntityId);
      if (legalEntity) currencies.set(row.legalEntityId, legalEntity.currencyCode);
    }
    return rows.map((row) => SiteDto.from(row, currencies.get(row.legalEntityId)));
  }

  // Converts a COD limit to minor units, refusing one that is not in the legal entity's currency or not above zero
  private async codLimitOf(amount: CurrencyAmountDto, legalEntityId: string): Promise<bigint> {
    const legalEntity = await this.siteRepository.findLegalEntityById(legalEntityId);
    if (legalEntity && amount.currency !== legalEntity.currencyCode) {
      throw new BadRequestException({
        label: 'Currency Mismatch',
        detail: `The cash on delivery limit must be in ${legalEntity.currencyCode}, the currency of the site's legal entity.`,
        errors: [{ field: 'codMaxAmount', message: 'Wrong currency' }],
      });
    }
    const minor = majorToMinor(amount.value, amount.currency as CurrencyCode, 'codMaxAmount');
    if (minor <= 0n) {
      throw new BadRequestException({
        label: 'Invalid COD Limit',
        detail: 'The cash on delivery limit must be more than zero. Clear it to take orders of any value.',
        errors: [{ field: 'codMaxAmount', message: 'Must be above zero' }],
      });
    }
    return minor;
  }

  // Resequences an LE's sites to close gaps
  private async compactSiblings(orgId: string, legalEntityId: string): Promise<void> {
    const siblings = await this.siteRepository.siblingsOrdered(orgId, legalEntityId);
    if (siblings.length === 0) return;
    await this.siteRepository.setSortOrders(sequentialSortOrders(siblings.map((sibling) => sibling.id)));
  }

  // Ensures the site group exists in the same organization
  private async validateGroup(orgId: string, groupId: string): Promise<void> {
    const group = await this.siteRepository.findSiteGroupById(groupId);
    if (!group || group.organizationId !== orgId) {
      throw new BadRequestException({
        label: 'Invalid Site Group',
        detail: 'The site group does not exist or belongs to a different organization.',
      });
    }
  }

  // Validates a site's legal entity and registration links
  private async validateEntityLinks(
    orgId: string,
    effective: { legalEntityId: string | null; registrationId: string | null },
  ): Promise<LegalEntity | null> {
    let legalEntity: LegalEntity | null = null;

    if (effective.legalEntityId) {
      const found = await this.siteRepository.findLegalEntityById(effective.legalEntityId);
      if (!found || found.organizationId !== orgId) {
        throw new BadRequestException({
          label: 'Invalid Legal Entity',
          detail: 'The legal entity does not exist or belongs to a different organization.',
        });
      }
      legalEntity = found;
    }

    if (effective.registrationId) {
      if (!legalEntity) {
        throw new BadRequestException({
          label: 'Missing Legal Entity',
          detail: 'Assign a legal entity before attaching a tax registration.',
        });
      }
    }

    return legalEntity;
  }
}
