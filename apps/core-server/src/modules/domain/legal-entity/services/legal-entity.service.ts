import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import type { FeatureLocks } from '@vritti/platform/licensing';
import { AUTH_STATUS_EVENTS, LegalEntityUpdatedEvent } from '@/common/events/auth-status.events';
import { LegalEntityContextCacheService } from '@/context/legal-entity-context/legal-entity-context-cache.service';
import { PurchasingOrgContextCacheService } from '@/context/purchasing-org-context/purchasing-org-context-cache.service';
import type { LegalEntity, TaxRegime } from '@/db/schema';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { normalizeLocks } from '@/rbac/permission-dependencies';
import { sequentialSortOrders } from '@/utils/sort-order';
import { LegalEntityDto } from '../dto/entity/legal-entity.dto';
import type { CreateLegalEntityInternalDto } from '../dto/request/create-legal-entity-internal.dto';
import type { UpdateLegalEntityInternalDto } from '../dto/request/update-legal-entity-internal.dto';
import { LegalEntityDomainRepository } from '../repositories/legal-entity.repository';

@Injectable()
export class LegalEntityDomainService {
  private readonly logger = new Logger(LegalEntityDomainService.name);

  constructor(
    private readonly legalEntityRepository: LegalEntityDomainRepository,
    private readonly catalogService: CatalogDomainService,
    private readonly eventEmitter: EventEmitter2,
    private readonly ownerNameCache: OwnerNameCacheService,
    private readonly legalEntityContextCache: LegalEntityContextCacheService,
    private readonly purchasingOrgContextCache: PurchasingOrgContextCacheService,
  ) {}

  // Returns legal entities as select options, excluding a node and its descendant subtree
  findForSelect(query: SelectOptionsQueryDto, excludeId?: string): Promise<SelectQueryResult> {
    return this.legalEntityRepository.findForSelectOptions(query, excludeId);
  }

  // Returns the legal entity's feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocks | null> {
    const legalEntity = await this.legalEntityRepository.findById(id);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');
    return legalEntity.featureLocks ?? null;
  }

  // Replaces the legal entity's feature lock deny-list
  async setFeatureLocks(id: string, featureLocks: FeatureLocks | null): Promise<SuccessResponseDto> {
    const legalEntity = await this.legalEntityRepository.findById(id);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');

    const snapshot = featureLocks ? await this.catalogService.getActiveSnapshot() : null;
    const expanded = normalizeLocks(featureLocks, snapshot);

    await this.legalEntityRepository.update(id, { featureLocks: expanded, updatedAt: new Date() });

    this.logger.log(
      `Set feature locks for legal entity ${id}: ${featureLocks ? pluralize('feature', Object.keys(featureLocks).length, true) : 'inherit full plan'}`,
    );
    this.eventEmitter.emit(
      AUTH_STATUS_EVENTS.LEGAL_ENTITY_UPDATED,
      new LegalEntityUpdatedEvent(id, legalEntity.organizationId),
    );
    return { success: true, message: 'Legal entity feature locks updated successfully.' };
  }

  // Creates a legal entity; afterInsert runs inside the insert's transaction, so its refusal leaves no legal entity
  async create(
    orgId: string,
    dto: CreateLegalEntityInternalDto,
    afterInsert: (legalEntity: LegalEntityDto) => Promise<unknown>,
  ): Promise<LegalEntityDto> {
    const existing = await this.legalEntityRepository.findByOrgAndCode(orgId, dto.code);
    if (existing) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A legal entity with code "${dto.code}" already exists in this organization.`,
      });
    }

    if (dto.parentId) await this.assertParentInOrg(dto.parentId, orgId);

    const sortOrder = dto.sortOrder ?? (await this.legalEntityRepository.nextSortOrder(orgId, dto.parentId ?? null));
    const legalEntity = await this.legalEntityRepository.transaction(async () => {
      const inserted = LegalEntityDto.from(
        await this.legalEntityRepository.create({
          organizationId: orgId,
          code: dto.code,
          name: dto.name,
          country: dto.country.toUpperCase(),
          currencyCode: dto.currencyCode.toUpperCase(),
          taxRegime: dto.taxRegime as TaxRegime,
          taxId: dto.taxId ?? null,
          ...(dto.fiscalYearStart !== undefined && { fiscalYearStart: dto.fiscalYearStart }),
          parentId: dto.parentId ?? null,
          sortOrder,
        }),
      );
      await afterInsert(inserted);
      return inserted;
    });

    this.logger.log(`Created legal entity "${dto.name}" (${legalEntity.id}) for org ${orgId}`);
    return legalEntity;
  }

  // Updates a legal entity; afterUpdate runs inside the update's transaction, so its refusal leaves it unchanged
  async update(
    id: string,
    dto: UpdateLegalEntityInternalDto,
    afterUpdate?: (legalEntity: LegalEntityDto) => Promise<unknown>,
  ): Promise<SuccessResponseDto> {
    const legalEntity = await this.legalEntityRepository.findById(id);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');

    if (dto.code && dto.code !== legalEntity.code) {
      const existing = await this.legalEntityRepository.findByOrgAndCode(legalEntity.organizationId, dto.code);
      if (existing) {
        throw new ConflictException({
          label: 'Duplicate Code',
          detail: `A legal entity with code "${dto.code}" already exists in this organization.`,
        });
      }
    }

    const fixed = fixedFieldChanges(legalEntity, dto);
    if (fixed.length > 0 && (await this.legalEntityRepository.countSitesByLegalEntity(id)) > 0) {
      throw legalEntityInUse(fixed);
    }

    if (dto.parentId) {
      await this.assertParentInOrg(dto.parentId, legalEntity.organizationId);
      await this.assertNoCycle(id, dto.parentId);
    }

    const oldParentId = legalEntity.parentId;
    const reparented = dto.parentId !== undefined && dto.parentId !== oldParentId;
    const effectiveSortOrder =
      dto.sortOrder !== undefined
        ? dto.sortOrder
        : reparented
          ? await this.legalEntityRepository.nextSortOrder(legalEntity.organizationId, dto.parentId ?? null)
          : undefined;

    await this.legalEntityRepository.transaction(async () => {
      const updated = await this.legalEntityRepository.update(id, {
        ...(dto.code && { code: dto.code }),
        ...(dto.name && { name: dto.name }),
        ...(dto.country && { country: dto.country.toUpperCase() }),
        ...(dto.currencyCode && { currencyCode: dto.currencyCode.toUpperCase() }),
        ...(dto.taxRegime && { taxRegime: dto.taxRegime as TaxRegime }),
        ...(dto.taxId !== undefined && { taxId: dto.taxId }),
        ...(dto.fiscalYearStart !== undefined && { fiscalYearStart: dto.fiscalYearStart }),
        ...(dto.parentId !== undefined && { parentId: dto.parentId }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(effectiveSortOrder !== undefined && { sortOrder: effectiveSortOrder }),
        updatedAt: new Date(),
      });
      if (reparented) await this.compactSiblings(legalEntity.organizationId, oldParentId);
      if (afterUpdate) await afterUpdate(LegalEntityDto.from(updated));
    });

    if (dto.name) await this.ownerNameCache.invalidate('le', id);
    if (dto.currencyCode || dto.country || dto.fiscalYearStart !== undefined) {
      await this.legalEntityContextCache.invalidate(id);
      await this.purchasingOrgContextCache.invalidateAll();
    }

    this.logger.log(`Updated legal entity ${id}`);
    this.eventEmitter.emit(
      AUTH_STATUS_EVENTS.LEGAL_ENTITY_UPDATED,
      new LegalEntityUpdatedEvent(id, legalEntity.organizationId),
    );
    return { success: true, message: 'Legal entity updated successfully.' };
  }

  // Deactivates a legal entity
  async deactivate(id: string): Promise<SuccessResponseDto> {
    const legalEntity = await this.legalEntityRepository.findById(id);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');

    await this.legalEntityRepository.update(id, { isActive: false, updatedAt: new Date() });

    this.logger.log(`Deactivated legal entity "${legalEntity.name}" (${id})`);
    return { success: true, message: 'Legal entity deactivated successfully.' };
  }

  // Deletes a legal entity after reference checks; afterDelete runs inside the delete's transaction
  async remove(id: string, afterDelete: () => Promise<unknown>): Promise<SuccessResponseDto> {
    const legalEntity = await this.legalEntityRepository.findById(id);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');

    const siteCount = await this.legalEntityRepository.countSitesByLegalEntity(id);
    if (siteCount > 0) {
      throw new ConflictException({
        label: 'Cannot Delete',
        detail: `This legal entity is linked to ${pluralize('site', siteCount, true)}. Unlink them before deleting.`,
      });
    }

    const childCount = await this.legalEntityRepository.countChildren(id);
    if (childCount > 0) {
      throw new ConflictException({
        label: 'Cannot Delete',
        detail: `This legal entity has ${pluralize('child legal entity', childCount, true)}. Remove or reassign them first.`,
      });
    }

    const { organizationId, parentId } = legalEntity;
    await this.legalEntityRepository.transaction(async () => {
      await this.legalEntityRepository.delete(id);
      await this.compactSiblings(organizationId, parentId);
      await afterDelete();
    });

    this.logger.log(`Deleted legal entity "${legalEntity.name}" (${id})`);
    this.eventEmitter.emit(
      AUTH_STATUS_EVENTS.LEGAL_ENTITY_UPDATED,
      new LegalEntityUpdatedEvent(id, legalEntity.organizationId),
    );
    return { success: true, message: 'Legal entity deleted successfully.' };
  }

  // Reorders sibling legal entities
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    const legalEntities = await this.legalEntityRepository.findByIds(orgId, ids);
    if (legalEntities.length !== ids.length) {
      throw new BadRequestException({
        label: 'Invalid Legal Entities',
        detail: 'One or more legal entities do not exist or belong to a different organization.',
      });
    }

    await this.legalEntityRepository.setSortOrders(sequentialSortOrders(ids));

    this.logger.log(`Reordered ${pluralize('legal entity', ids.length, true)} for org ${orgId}`);
    for (const legalEntity of legalEntities) {
      this.eventEmitter.emit(
        AUTH_STATUS_EVENTS.LEGAL_ENTITY_UPDATED,
        new LegalEntityUpdatedEvent(legalEntity.id, orgId),
      );
    }
    return { success: true, message: 'Legal entities reordered successfully.' };
  }

  // Resequences a parent's siblings to close gaps
  private async compactSiblings(orgId: string, parentId: string | null): Promise<void> {
    const siblings = await this.legalEntityRepository.siblingsOrdered(orgId, parentId);
    if (siblings.length === 0) return;
    await this.legalEntityRepository.setSortOrders(sequentialSortOrders(siblings.map((sibling) => sibling.id)));
  }

  // Returns a legal entity by ID
  async findById(id: string): Promise<LegalEntityDto> {
    const legalEntity = await this.legalEntityRepository.findById(id);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');
    return LegalEntityDto.from(legalEntity);
  }

  // Returns one of the organization's legal entities, or a 404 when it is not the organization's
  async findInOrgOrThrow(orgId: string, id: string): Promise<LegalEntityDto> {
    const [legalEntity] = await this.legalEntityRepository.findByIds(orgId, [id]);
    if (!legalEntity) throw new NotFoundException('Legal entity not found.');
    return LegalEntityDto.from(legalEntity);
  }

  // Returns the org's legal entities and tax registrations Registrations moved to commerce, so the aggregate assembles
  // them in the API layer
  async listByOrg(orgId: string): Promise<LegalEntityDto[]> {
    const entities = await this.legalEntityRepository.findByOrg(orgId);
    return entities.map(LegalEntityDto.from);
  }

  // Ensures the parent exists in the same organization
  private async assertParentInOrg(parentId: string, orgId: string): Promise<void> {
    const parent = await this.legalEntityRepository.findById(parentId);
    if (!parent || parent.organizationId !== orgId) {
      throw new BadRequestException({
        label: 'Invalid Parent',
        detail: 'The parent legal entity does not exist or belongs to a different organization.',
      });
    }
  }

  // Rejects a parent that would form a cycle
  private async assertNoCycle(id: string, parentId: string): Promise<void> {
    let cursor: string | null = parentId;
    let guard = 0;
    while (cursor && guard < 100) {
      if (cursor === id) {
        throw new BadRequestException({
          label: 'Invalid Parent',
          detail: 'A legal entity cannot be nested under itself or one of its own subsidiaries.',
        });
      }
      const node = await this.legalEntityRepository.findById(cursor);
      cursor = node?.parentId ?? null;
      guard += 1;
    }
  }
}

// The fields that are fixed once a legal entity has sites or tax registrations — its country, currency and fiscal year
// start — that an update would change
export function fixedFieldChanges(
  legalEntity: Pick<LegalEntity, 'country' | 'currencyCode' | 'fiscalYearStart'>,
  dto: Pick<UpdateLegalEntityInternalDto, 'country' | 'currencyCode' | 'fiscalYearStart'>,
): string[] {
  return [
    dto.country !== undefined && dto.country.toUpperCase() !== legalEntity.country && 'country',
    dto.currencyCode !== undefined && dto.currencyCode.toUpperCase() !== legalEntity.currencyCode && 'currencyCode',
    dto.fiscalYearStart !== undefined && dto.fiscalYearStart !== legalEntity.fiscalYearStart && 'fiscalYearStart',
  ].filter((field): field is string => field !== false);
}

// The refusal of a change to fields fixed once the legal entity is in use
export function legalEntityInUse(fields: string[]): ConflictException {
  return new ConflictException({
    label: 'Legal Entity In Use',
    detail:
      'Its country, currency and fiscal year start are fixed once the legal entity has sites or tax registrations.',
    errors: fields.map((field) => ({ field, message: 'Fixed once in use' })),
  });
}
