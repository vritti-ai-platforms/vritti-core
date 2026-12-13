import { Injectable, Logger } from '@nestjs/common';
import { compareCount, type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, ForbiddenException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  BOM_RULES,
  type CatalogChannelType,
  CatalogChannelTypeValues,
  catalogListings,
  type FulfilmentType,
  FulfilmentTypeValues,
  offeringDimensions,
  offerings,
  offeringVariants,
  workspaceScopeOf,
} from '@/db/schema';
import { OfferingDto, type OfferingTableRowDto } from '../dto/entity/offering.dto';
import { OfferingCountsDto } from '../dto/entity/offering-counts.dto';
import type { BulkSetOfferingStatusDto } from '../dto/request/bulk-set-offering-status.dto';
import type { CreateOfferingDto } from '../dto/request/create-offering.dto';
import type { SetOfferingFulfilmentDto } from '../dto/request/set-offering-fulfilment.dto';
import type { SetOfferingStatusDto } from '../dto/request/set-offering-status.dto';
import type { SetOfferingTaxClassDto } from '../dto/request/set-offering-tax-class.dto';
import type { UpdateOfferingDto } from '../dto/request/update-offering.dto';
import {
  type ChannelSlotRow,
  type ChannelTarget,
  type OfferingExclusionRow,
  OfferingsDomainRepository,
  type OfferingTableRow,
  type OfferingTargetRow,
  type OfferingWithOwnership,
} from '../repositories/offerings.repository';

@Injectable()
export class OfferingsDomainService {
  private readonly logger = new Logger(OfferingsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    name: { column: offerings.name, type: 'string' },
    code: { column: offerings.code, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    name: { column: offerings.name, type: 'string' },
    code: { column: offerings.code, type: 'string' },
    fulfilmentType: { column: offerings.fulfilmentType, type: 'string' },
    categoryId: { column: offerings.categoryId, type: 'string' },
    taxClassId: { column: offerings.taxClassId, type: 'string' },
    isActive: { column: offerings.isActive, type: 'boolean' },
    dimensionCount: {
      expression: compareCount(
        sql`(select count(*) from ${offeringDimensions} where ${offeringDimensions.offeringId} = ${offerings.id})`,
      ),
      type: 'number',
    },
    variantCount: {
      expression: compareCount(
        sql`(select count(*) from ${offeringVariants} where ${offeringVariants.offeringId} = ${offerings.id})`,
      ),
      type: 'number',
    },
  };

  constructor(private readonly repository: OfferingsDomainRepository) {}

  // Creates an offering owned by the calling workspace; the database stamps the owner from its GUCs
  async create(data: CreateOfferingDto): Promise<CreateResponseDto<OfferingDto>> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(data.name, data.code);
    if (nameTaken) {
      throw new ConflictException({
        label: 'Duplicate Name',
        detail: `You already have an offering called "${data.name}".`,
        errors: [{ field: 'name', message: 'Name already in use' }],
      });
    }
    if (codeTaken) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `The code "${data.code}" is already in use in this organization. Codes must be unique because every variant Code is built from them.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }

    const entity = await this.repository.create(data);
    this.logger.log(`Created offering ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `"${entity.name}" created. Add its dimensions, then generate variants.`,
      data: OfferingDto.from(entity, {
        dimensionCount: 0,
        variantCount: 0,
        variantsFollowingTaxClassCount: 0,
        variantsMissingBomCount: 0,
        isOwned: true,
        canDelete: true,
      }),
    };
  }

  async update(id: string, data: Omit<UpdateOfferingDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireOwned(id);

    if (data.name && data.name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.repository.findByName(data.name);
      if (duplicate) {
        throw new ConflictException({
          label: 'Duplicate Name',
          detail: `You already have an offering called "${data.name}".`,
          errors: [{ field: 'name', message: 'Name already in use' }],
        });
      }
    }
    if (data.code && data.code !== existing.code) this.assertCodeChangeable(existing);

    await this.repository.update(id, data);
    return { success: true, message: `"${data.name ?? existing.name}" updated.` };
  }

  // Sets the offering's tax class and cascades it to every variant that has not been overridden
  async setTaxClass(id: string, data: SetOfferingTaxClassDto): Promise<SuccessResponseDto> {
    const existing = await this.requireOwned(id);
    if (existing.taxClassId === data.taxClassId) {
      return { success: true, message: `"${existing.name}" already uses that tax class.` };
    }

    const cascaded = await this.repository.transaction(async (tx) => {
      await this.repository.update(id, { taxClassId: data.taxClassId }, tx);
      return this.repository.applyTaxClassToVariants(id, data.taxClassId, tx);
    });

    // Every variant that did not take the cascade is one holding its own class
    const overridden = existing.variantCount - cascaded;
    this.logger.log(`Set tax class on offering ${existing.code} (${id}), cascaded to ${cascaded} variants`);
    return {
      success: true,
      message: `Tax class updated on "${existing.name}" and ${pluralize('variant', cascaded, true)}${
        overridden > 0 ? `. ${pluralize('variant', overridden, true)} kept their own` : ''
      }.`,
    };
  }

  // Changes what the offering is, and cascades to every variant that has not pinned its own.
  async setFulfilment(id: string, data: Omit<SetOfferingFulfilmentDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireOwned(id);
    const next = data.fulfilmentType as FulfilmentType;
    if (existing.fulfilmentType === next) {
      return { success: true, message: `"${existing.name}" is already ${next.toLowerCase()}.` };
    }

    const rule = BOM_RULES[next];
    const breaching = await this.repository.findVariantsBreachingBomRule(id, rule.max, rule.min);
    if (breaching.length > 0) {
      throw new ConflictException({
        label: 'Variants Do Not Fit',
        detail: `${pluralize('variant', breaching.length, true)} cannot be ${next.toLowerCase()} as they stand: ${breaching.map((code) => `"${code}"`).join(', ')}. Adjust their components, or pin their own fulfilment type first.`,
      });
    }

    const cascaded = await this.repository.transaction(async (tx) => {
      await this.repository.update(id, { fulfilmentType: next }, tx);
      return this.repository.applyFulfilmentToVariants(id, next, tx);
    });

    const pinned = existing.variantCount - cascaded;
    this.logger.log(`Set fulfilment on offering ${existing.code} (${id}) to ${next}, cascaded to ${cascaded} variants`);
    return {
      success: true,
      message: `"${existing.name}" is now ${next.toLowerCase()}, along with ${pluralize('variant', cascaded, true)}${
        pinned > 0 ? `. ${pluralize('variant', pinned, true)} kept their own` : ''
      }.`,
    };
  }

  // An offering with no variants would be available with nothing behind it, so activation is gated on one
  async setStatus(id: string, data: SetOfferingStatusDto): Promise<SuccessResponseDto> {
    const existing = await this.requireOwned(id);
    if (data.isActive) {
      if (existing.variantCount === 0) {
        throw new ConflictException({
          label: 'No Variants',
          detail: `"${existing.name}" has no variants yet. Generate at least one before activating it.`,
        });
      }
    }
    await this.repository.bulkSetStatus([id], data.isActive);
    return { success: true, message: `"${existing.name}" ${data.isActive ? 'activated' : 'deactivated'}.` };
  }

  // The batch form of setStatus.
  async bulkSetStatus(data: BulkSetOfferingStatusDto): Promise<SuccessResponseDto> {
    const rows = await this.repository.findByIds(data.ids);
    if (rows.length !== data.ids.length) {
      throw new NotFoundException({
        label: 'Offerings Not Found',
        detail: 'Some of the selected offerings no longer exist. Refresh and try again.',
      });
    }

    const foreign = rows.filter((row) => !row.isOwned);
    if (foreign.length > 0) {
      throw new ForbiddenException({
        label: 'Not Your Offerings',
        detail: `${pluralize('offering', foreign.length, true)} in this selection belong to a wider scope. Switch to the workspace that owns them.`,
      });
    }

    if (data.isActive) {
      const empty = rows.filter((row) => row.variantCount === 0);
      if (empty.length > 0) {
        throw new ConflictException({
          label: 'No Variants',
          detail: `${pluralize('offering', empty.length, true)} in this selection have no variants yet. Generate at least one before activating.`,
        });
      }
    }

    await this.repository.bulkSetStatus(data.ids, data.isActive);
    this.logger.log(`Bulk ${data.isActive ? 'activated' : 'deactivated'} ${data.ids.length} offerings`);
    return {
      success: true,
      message: `${pluralize('offering', rows.length, true)} marked ${data.isActive ? 'active' : 'inactive'}.`,
    };
  }

  async findById(id: string): Promise<OfferingDto> {
    const row = await this.repository.findDetailById(id);
    if (!row) throw new NotFoundException('Offering not found.');
    return this.toDto(row);
  }

  // Returns paginated, filtered, and sorted offerings for the data table
  async findForTable(state: TableState): Promise<{ result: OfferingTableRowDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, OfferingsDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, OfferingsDomainService.SEARCH_FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...OfferingsDomainService.SEARCH_FIELD_MAP,
      ...OfferingsDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findForTable({
      where: where,
      orderBy: orderBy.length > 0 ? orderBy : [asc(offerings.name)],
      limit,
      offset,
    });

    return { result: rows.map((row) => this.toTableDto(row)), count };
  }

  // Offering options for select dropdowns, restricted to active offerings
  findForSelect(query: SelectOptionsQueryDto & { catalogId?: string }): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: offerings.id } },
      label: { default: 'name', allowed: { name: offerings.name } },
      description: { default: null, allowed: { code: offerings.code } },
      orderBy: { default: 'name', allowed: { name: offerings.name, code: offerings.code } },
      conditions: [eq(offerings.isActive, true), ...this.listableInCatalog(query.catalogId)],
    });
  }

  // Flat rows for the file export.
  async findForExport(page: { limit: number; offset: number }): Promise<Record<string, unknown>[]> {
    const rows = await this.repository.findForExport(page);
    return rows.map((row) => ({
      Code: row.code,
      Name: row.name,
      Description: row.description ?? '',
      Fulfilment: row.fulfilmentType,
      Owner: workspaceScopeOf(row),
      Dimensions: row.dimensionCount,
      Variants: row.variantCount,
      Status: row.isActive ? 'Active' : 'Inactive',
    }));
  }

  // Where this offering sells, a row per target rather than per channel.
  //
  // A channel naming no target is the default every target of its kind inherits, so the row an operator acts
  // on is the target: one app, one till. Each target's channel is the most specific one that covers it, ranked
  // the way channelSpecificity ranks them — its own override first, then the narrowest default in reach.
  // Targets whose catalog carries nothing of this offering are left out; there is nothing to say about them.
  async findTargetsForOffering(offeringId: string, appIds: string[]): Promise<OfferingTargetRow[]> {
    await this.findById(offeringId);

    const [slots, listedCounts, exclusions, variants, terminals] = await Promise.all([
      this.repository.findChannelSlots(),
      this.repository.findListedCountsByChannel(offeringId),
      this.repository.findOfferingExclusions(offeringId),
      this.repository.countVariants(offeringId),
      this.repository.findPosTerminals(),
    ]);

    const listedBy = new Map(listedCounts.map((row) => [row.channelId, row.listed]));
    const rows: OfferingTargetRow[] = [];

    for (const [type, targets] of OfferingsDomainService.targetsByType(appIds, terminals)) {
      for (const target of targets) {
        const channel = OfferingsDomainService.channelFor(slots, type, target);
        if (!channel) continue;

        const listed = listedBy.get(channel.channelId) ?? 0;
        if (listed === 0) continue;

        rows.push({
          type,
          targetId: target.id,
          targetName: target.name,
          targetKind: target.kind,
          catalogId: channel.catalogId,
          catalogName: channel.catalogName,
          // An override is this target's own channel; anything else is the default it inherits
          isAssigned: channel.appId === target.id || channel.terminalId === target.id,
          isOwn: channel.isOwn,
          variants,
          listed,
          available: listed - OfferingsDomainService.excludedCount(exclusions, channel.channelId, target),
        });
      }
    }

    return rows;
  }

  // Counts an offering's dimensions, attributes and variants, one per tab of its detail page
  async findCounts(id: string): Promise<OfferingCountsDto> {
    return OfferingCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  // Deleting cascades into dimensions and variants, so it is blocked while any variant exists — each variant goes
  // through its own delete rules first. Order and checkout lines keep their own copy and lose only the link
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireOwned(id);
    if (existing.variantCount > 0) {
      throw new ConflictException({
        label: 'Offering In Use',
        detail: `"${existing.name}" still has ${pluralize('variant', existing.variantCount, true)}. Remove them first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted offering ${existing.code} (${id})`);
    return { success: true, message: `"${existing.name}" deleted.` };
  }

  // Hides an offering whose every active variant is already listed for any batch in this catalog —
  // picking it would open a form with nothing left to choose
  private listableInCatalog(catalogId?: string): SQL[] {
    if (!catalogId) return [];
    return [
      sql`exists (
        select 1 from ${offeringVariants} v
        where v.offering_id = ${offerings.id}
          and v.is_active
          and v.is_offering_active
          and not exists (
            select 1 from ${catalogListings} cl
            where cl.offering_variant_id = v.id
              and cl.catalog_id = ${catalogId}
              and cl.inventory_item_mrp_id is null
          )
      )` as SQL,
    ];
  }

  // An app is a target of both storefront types; a till is a target of POS alone
  private static targetsByType(
    appIds: string[],
    terminals: { id: string; name: string }[],
  ): [CatalogChannelType, ChannelTarget[]][] {
    const apps = appIds.map((id) => ({ id, name: '', kind: 'APP' as const }));
    const tills = terminals.map((terminal) => ({ ...terminal, kind: 'TERMINAL' as const }));
    return [
      [CatalogChannelTypeValues.APP, apps],
      [CatalogChannelTypeValues.B2B, apps],
      [CatalogChannelTypeValues.POS, tills],
    ];
  }

  // The channel serving one target: its own override if it has one, else the narrowest default in reach.
  // The slots arrive ranked by specificity, so the first match is the winner.
  private static channelFor(
    slots: ChannelSlotRow[],
    type: CatalogChannelType,
    target: ChannelTarget,
  ): ChannelSlotRow | undefined {
    return slots.find((slot) => {
      if (slot.type !== type) return false;
      const named = target.kind === 'APP' ? slot.appId : slot.terminalId;
      const other = target.kind === 'APP' ? slot.terminalId : slot.appId;
      return other === null && (named === null || named === target.id);
    });
  }

  // Variants this target cannot be offered: the channel's own exclusions plus the ones naming this target
  private static excludedCount(exclusions: OfferingExclusionRow[], channelId: string, target: ChannelTarget): number {
    const hit = new Set<string>();
    for (const exclusion of exclusions) {
      if (exclusion.channelId !== channelId) continue;

      const forChannel = exclusion.appId === null && exclusion.terminalId === null;
      const forTarget = target.kind === 'APP' ? exclusion.appId === target.id : exclusion.terminalId === target.id;
      if (forChannel || forTarget) hit.add(exclusion.variantId);
    }
    return hit.size;
  }

  // The code is the first segment of every Code derived from it.
  private assertCodeChangeable(existing: OfferingWithOwnership): void {
    if (existing.variantCount > 0) {
      throw new ConflictException({
        label: 'Code Locked',
        detail: `"${existing.name}" already has ${pluralize('variant', existing.variantCount, true)}, whose SKUs were built from "${existing.code}". Delete them before recoding.`,
        errors: [{ field: 'code', message: 'Locked once variants exist' }],
      });
    }
  }

  // Loads an offering by ID, throwing if not found or owned by a wider scope
  private async requireOwned(id: string): Promise<OfferingWithOwnership> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Offering not found.');
    if (!existing.isOwned) {
      throw new ForbiddenException({
        label: 'Not Your Offering',
        detail: `"${existing.name}" belongs to a wider scope. Switch to the workspace that owns it, or create your own.`,
      });
    }
    return existing;
  }

  // The list read measures no tax-class or BOM counts, so the row it returns does not carry them
  private toTableDto(row: OfferingTableRow): OfferingTableRowDto {
    return OfferingDto.fromTableRow(row, {
      dimensionCount: row.dimensionCount,
      variantCount: row.variantCount,
      isOwned: row.isOwned,
      canDelete: row.isOwned && row.variantCount === 0,
    });
  }

  // A SERVICE offering needs no BOM line, so nothing is ever "missing" for one
  private toDto(row: OfferingWithOwnership): OfferingDto {
    return OfferingDto.from(row, {
      dimensionCount: row.dimensionCount,
      variantCount: row.variantCount,
      variantsFollowingTaxClassCount: row.variantsFollowingTaxClass,
      variantsMissingBomCount: row.fulfilmentType === FulfilmentTypeValues.SERVICE ? 0 : row.variantsWithoutBom,
      isOwned: row.isOwned,
      canDelete: row.isOwned && row.variantCount === 0,
    });
  }
}
