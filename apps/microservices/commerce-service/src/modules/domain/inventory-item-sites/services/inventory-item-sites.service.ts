import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableFilters, TableState } from '@vritti/api-sdk/data-table';
import { and, not } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto, type CurrencyCode } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type InventoryItemSite,
  inventoryItemSites,
  inventoryItems,
  notAtSiteMatches,
  type PurchasingGroup,
  ReplenishmentMethodValues,
  SiteItemStatusValues,
  siteStockStatusMatchesSql,
  stockStatusCondition,
} from '@/db/schema';
import { ItemSiteSourcingRowDto } from '../dto/entity/item-site-sourcing-row.dto';
import type { ItemStockBySiteDto, SiteItemStockDto } from '../dto/entity/item-site-stock.dto';
import type { BlockSiteItemDto } from '../dto/request/block-site-item.dto';
import type { BulkBlockSiteItemsDto } from '../dto/request/bulk-block-site-items.dto';
import type { BulkCreateSiteItemDto } from '../dto/request/bulk-create-site-items.dto';
import type { BulkSiteItemsDto } from '../dto/request/bulk-site-items.dto';
import type { CreateSiteItemDto } from '../dto/request/create-site-item.dto';
import type {
  ManualReplenishmentDto,
  ReorderPointReplenishmentDto,
  ReplenishmentDto,
} from '../dto/request/replenishment.dto';
import type { SetSourcingRulesRequiredDto } from '../dto/request/set-sourcing-rules-required.dto';
import type { SiteItemRefDto } from '../dto/request/site-item-ref.dto';
import {
  InventoryItemSitesDomainRepository,
  type InventoryItemSiteWithGroup,
  itemSiteStock,
  type SiteItemUsage,
} from '../repositories/inventory-item-sites.repository';
import { type LegalEntityValuation, startingValuationOf } from './starting-valuation';

type Replenishment = Pick<InventoryItemSite, 'replenishment' | 'safetyStock' | 'reorderPoint' | 'maxStock'>;

type ReplenishmentLevels =
  | Pick<ManualReplenishmentDto, 'replenishment'>
  | Pick<ReorderPointReplenishmentDto, 'replenishment' | 'safetyStock' | 'reorderPoint' | 'maxStock'>;

type FieldError = { field: string; message: string };

export type AssignedPurchasingGroup = Pick<PurchasingGroup, 'id' | 'name'>;

@Injectable()
export class InventoryItemSitesDomainService {
  private readonly logger = new Logger(InventoryItemSitesDomainService.name);

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    stockStatus: {
      multiExpression: (values, operator) => {
        const matches = siteStockStatusMatchesSql(values, itemSiteStock);
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
  };

  private static readonly SOURCING_FIELD_MAP: FieldMap = {
    siteId: { column: inventoryItemSites.siteId, type: 'string' },
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    sourcingRulesRequired: { column: inventoryItemSites.sourcingRulesRequired, type: 'boolean' },
    purchasingGroupId: { column: inventoryItemSites.purchasingGroupId, type: 'string' },
  };

  private static readonly LEVEL_LABELS: Record<string, string> = {
    safetyStock: 'Safety stock',
    reorderPoint: 'Reorder point',
    maxStock: 'Maximum stock',
  };

  constructor(private readonly repository: InventoryItemSitesDomainRepository) {}

  // Adds the item to a site with how it is replenished and valued there, which lets the site buy and stock it; the
  // request's legal entity stamps the row. It takes the given purchasing group, else the one a reference site buys the
  // item through, else the organization's default; and the legal entity's price control where none is given
  async create(
    dto: CreateSiteItemDto,
    defaultPurchasingGroupId: string,
    legalEntity: LegalEntityValuation,
  ): Promise<InventoryItemSite> {
    const existing = await this.repository.findByCompositeKey(dto.inventoryItemId, dto.siteId);
    if (existing) throw new ConflictException('The site already carries this item.');
    const purchasingGroupId =
      dto.purchasingGroupId ??
      (dto.referenceSiteId ? await this.purchasingGroupAt(dto.inventoryItemId, dto.referenceSiteId) : null) ??
      defaultPurchasingGroupId;
    const allowsDecimal = await this.repository.findUnitAllowsDecimal(dto.inventoryItemId);
    const { valuation, errors } = startingValuationOf(
      dto,
      await this.repository.findTracking(dto.inventoryItemId),
      legalEntity,
    );
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Valuation Needs Attention',
        detail: 'How the site is to value the item is not complete.',
        errors,
      });
    }
    const entity = await this.repository.create({
      inventoryItemId: dto.inventoryItemId,
      siteId: dto.siteId,
      purchasingGroupId,
      ...this.replenishmentOf(dto, allowsDecimal),
      ...valuation,
    });
    this.logger.log(`Added inventory item ${dto.inventoryItemId} to site ${entity.siteId}`);
    return entity;
  }

  // Adds the given items to the request's site, each with how it is restocked there under the same rules as a single
  // add, bought by the given purchasing group and valued as its legal entity values new items; refused whole, naming
  // each item that is missing, already carried, has invalid levels or lacks the price it is to be valued at, so nothing
  // is written unless every item can be added
  async createMany(
    items: BulkCreateSiteItemDto[],
    purchasingGroupId: string,
    legalEntity: LegalEntityValuation,
  ): Promise<SuccessResponseDto> {
    const found = new Map(
      (await this.repository.findItemsToAdd(items.map((item) => item.inventoryItemId))).map((row) => [
        row.inventoryItemId,
        row,
      ]),
    );
    const errors: FieldError[] = [];
    const rows = items.flatMap((item) => {
      const field = `items.${item.inventoryItemId}`;
      const target = found.get(item.inventoryItemId);
      if (!target) {
        errors.push({ field, message: 'Item not found' });
        return [];
      }
      if (target.atSite) {
        errors.push({ field, message: 'Already carried at this site' });
        return [];
      }
      const levelErrors = this.replenishmentErrors(item, target.uomAllowDecimal);
      if (levelErrors.length > 0) {
        errors.push({ field, message: this.rowLevelMessage(levelErrors, target.uomSymbol) });
        return [];
      }
      const starting = startingValuationOf(item, target.tracking, legalEntity);
      if (starting.errors.length > 0) {
        errors.push({ field, message: starting.errors.map((error) => error.message).join('; ') });
        return [];
      }
      return [
        {
          inventoryItemId: item.inventoryItemId,
          purchasingGroupId,
          ...this.replenishmentOf(item, target.uomAllowDecimal),
          ...starting.valuation,
        },
      ];
    });
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', errors.length, true)} cannot be added; fix or untick them and add again.`,
        errors,
      });
    }
    const created = await this.repository.createMany(rows);
    this.logger.log(`Added ${created.length} inventory items to a site`);
    return { success: true, message: `${pluralize('item', created.length, true)} added to the site.` };
  }

  // Changes how a site replenishes the item: the method and, for a reorder point, its levels
  async update(dto: ReplenishmentDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findAtSiteOrThrow(dto.inventoryItemId, dto.siteId);
    const allowsDecimal = await this.repository.findUnitAllowsDecimal(dto.inventoryItemId);
    await this.repository.update(existing.id, this.replenishmentOf(dto, allowsDecimal));
    this.logger.log(`Updated replenishment of item ${dto.inventoryItemId} at site ${existing.siteId}`);
    return { success: true, message: 'Replenishment updated.' };
  }

  // Stops the site buying the item, with why; stock already on hand or on order still moves
  async block(dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findAtSiteOrThrow(dto.inventoryItemId, dto.siteId);
    if (existing.status === SiteItemStatusValues.BLOCKED) {
      throw new ConflictException({
        label: 'Already Blocked',
        detail: `Purchasing is blocked: ${existing.blockedReason}`,
      });
    }
    await this.repository.update(existing.id, {
      status: SiteItemStatusValues.BLOCKED,
      blockedReason: dto.reason.trim(),
      blockedAt: new Date(),
    });
    this.logger.log(`Blocked purchasing of item ${dto.inventoryItemId} at site ${existing.siteId}`);
    return { success: true, message: 'Purchasing blocked at the site.' };
  }

  // Stops the site buying the given items it carries and has not blocked yet, with one reason for all; the others are
  // skipped, and nothing changes when none of them can be blocked
  async blockMany(dto: BulkBlockSiteItemsDto): Promise<SuccessResponseDto> {
    const requested = [...new Set(dto.inventoryItemIds)];
    const blocked = await this.repository.blockMany(requested, dto.reason.trim(), dto.siteId);
    if (blocked === 0) {
      throw new ConflictException({
        label: 'Nothing to Block',
        detail: 'None of the selected items is carried here with purchasing allowed.',
      });
    }
    const skipped = requested.length - blocked;
    this.logger.log(`Blocked purchasing of ${blocked} items at a site, skipped ${skipped}`);
    return {
      success: true,
      message: [
        `Purchasing blocked for ${pluralize('item', blocked, true)}.`,
        skipped > 0 && `Skipped ${pluralize('item', skipped, true)} not carried here or already blocked.`,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Lets the site buy the item again
  async unblock(dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findAtSiteOrThrow(dto.inventoryItemId, dto.siteId);
    if (existing.status === SiteItemStatusValues.ACTIVE) {
      throw new ConflictException({ label: 'Not Blocked', detail: 'Purchasing of this item is not blocked here.' });
    }
    await this.repository.update(existing.id, {
      status: SiteItemStatusValues.ACTIVE,
      blockedReason: null,
      blockedAt: null,
    });
    this.logger.log(`Unblocked purchasing of item ${dto.inventoryItemId} at site ${existing.siteId}`);
    return { success: true, message: 'Purchasing unblocked at the site.' };
  }

  // Lets the site buy the given items again where it has blocked them; the others are skipped, and nothing changes when
  // none of them is blocked
  async unblockMany(dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    const requested = [...new Set(dto.inventoryItemIds)];
    const unblocked = await this.repository.unblockMany(requested, dto.siteId);
    if (unblocked === 0) {
      throw new ConflictException({
        label: 'Not Blocked',
        detail: 'Purchasing of none of the selected items is blocked here.',
      });
    }
    const skipped = requested.length - unblocked;
    this.logger.log(`Unblocked purchasing of ${unblocked} items at a site, skipped ${skipped}`);
    return {
      success: true,
      message: [
        `Purchasing allowed for ${pluralize('item', unblocked, true)}.`,
        skipped > 0 && `Skipped ${pluralize('item', skipped, true)} not blocked here.`,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Makes the site buy the item only through its sourcing rules, or lets the site's own rule decide
  async setSourcingRulesRequired(dto: SetSourcingRulesRequiredDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findAtSiteOrThrow(dto.inventoryItemId, dto.siteId);
    await this.repository.update(existing.id, { sourcingRulesRequired: dto.required });
    this.logger.log(
      `Set sourcing rules ${dto.required ? 'required' : 'optional'} for item ${dto.inventoryItemId} at site ${existing.siteId}`,
    );
    return {
      success: true,
      message: dto.required
        ? 'The site now requires sourcing rules for the item.'
        : "The site's own rule now decides whether the item needs sourcing rules.",
    };
  }

  // Sets the purchasing group that buys the item for the site
  async setPurchasingGroup(ref: SiteItemRefDto, group: AssignedPurchasingGroup): Promise<SuccessResponseDto> {
    const existing = await this.repository.findAtSiteOrThrow(ref.inventoryItemId, ref.siteId);
    await this.repository.update(existing.id, { purchasingGroupId: group.id });
    this.logger.log(`Set purchasing group ${group.id} for item ${ref.inventoryItemId} at site ${existing.siteId}`);
    return { success: true, message: `Purchasing group set to "${group.name}".` };
  }

  // Sets one purchasing group on the item at every site the request reaches that carries it
  async setPurchasingGroupOnAllSites(
    inventoryItemId: string,
    group: AssignedPurchasingGroup,
  ): Promise<SuccessResponseDto> {
    const changed = await this.repository.setPurchasingGroupOfItem(inventoryItemId, group.id);
    if (changed === 0) {
      throw new ConflictException({
        label: 'Not Carried at Any Site',
        detail: 'No site carries this item yet. Add it to a site first.',
      });
    }
    this.logger.log(`Set purchasing group ${group.id} for item ${inventoryItemId} at ${changed} sites`);
    return { success: true, message: `Purchasing group "${group.name}" set at ${pluralize('site', changed, true)}.` };
  }

  // Sets one purchasing group on the given items the named site, else the request's site, carries; the others are
  // skipped, and nothing changes when the site carries none of them
  async setPurchasingGroupMany(
    inventoryItemIds: string[],
    group: AssignedPurchasingGroup,
    siteId?: string,
  ): Promise<SuccessResponseDto> {
    const requested = [...new Set(inventoryItemIds)];
    if (requested.length === 0) {
      throw new BadRequestException({
        label: 'Nothing Selected',
        detail: 'Select the items to set the purchasing group on.',
      });
    }
    const changed = await this.repository.setPurchasingGroupMany(requested, group.id, siteId);
    if (changed === 0) {
      throw new ConflictException({
        label: 'Nothing to Set',
        detail: 'None of the selected items is carried here.',
      });
    }
    const skipped = requested.length - changed;
    this.logger.log(`Set purchasing group ${group.id} on ${changed} items at a site, skipped ${skipped}`);
    return {
      success: true,
      message: [
        `Purchasing group "${group.name}" set on ${pluralize('item', changed, true)}.`,
        skipped > 0 && `Skipped ${pluralize('item', skipped, true)} not carried here.`,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Returns one page of the items the request's sites carry with how each site sources them; RLS narrows the rows to the
  // request's sites
  async findSourcingForTable(state: TableState): Promise<{ result: ItemSiteSourcingRowDto[]; count: number }> {
    const fieldMap = InventoryItemSitesDomainService.SOURCING_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findSourcingForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: FilterProcessor.buildOrderBy(state.sort, fieldMap),
      limit,
      offset,
    });
    return { result: result.map(ItemSiteSourcingRowDto.from), count };
  }

  // Every site of the legal entity that carries the item, with the stock held there by location, valued in the legal
  // entity's currency and marked with whether the row passes the status filter; also whether the sites that do not
  // carry it pass it, which core needs to page the legal entity's sites. RLS narrows the rows to the legal entity's sites
  async findStockBySite(
    inventoryItemId: string,
    filters: TableFilters,
    leCurrencyCode: CurrencyCode,
  ): Promise<ItemStockBySiteDto> {
    const rows = await this.repository.findStockBySite(
      inventoryItemId,
      FilterProcessor.buildWhere(filters, InventoryItemSitesDomainService.FILTER_FIELD_MAP),
    );
    const { options, excludes } = stockStatusCondition(filters);
    return {
      rows: rows.map((row) => ({ ...row, stockValue: CurrencyAmountDto.from(row.stockValue, leCurrencyCode) })),
      sitesNotCarryingMatch: options.length === 0 || excludes !== notAtSiteMatches(options),
    };
  }

  // How the site carries the item and the stock it holds there, valued in the legal entity's currency; null while the site
  // does not carry it
  async findStockAtSite(
    inventoryItemId: string,
    siteId: string,
    leCurrencyCode: CurrencyCode,
  ): Promise<SiteItemStockDto | null> {
    const row = await this.repository.findStockAtSite(inventoryItemId, siteId);
    return row ? { ...row, stockValue: CurrencyAmountDto.from(row.stockValue, leCurrencyCode) } : null;
  }

  // How the named site, else the request's site, carries the item with its purchasing group's name; undefined while it
  // does not
  findWithGroup(inventoryItemId: string, siteId?: string): Promise<InventoryItemSiteWithGroup | undefined> {
    return this.repository.findWithGroup(inventoryItemId, siteId);
  }

  // The sites that already carry the item, which the add dialog's site picker leaves out
  async findSiteIdsForItem(inventoryItemId: string): Promise<string[]> {
    const rows = await this.repository.findByItem(inventoryItemId);
    return rows.map((row) => row.siteId);
  }

  // Returns every item the site carries
  findBySite(siteId: string): Promise<InventoryItemSite[]> {
    return this.repository.findBySite(siteId);
  }

  // Returns every site carrying the item
  findByItem(inventoryItemId: string): Promise<InventoryItemSite[]> {
    return this.repository.findByItem(inventoryItemId);
  }

  // Works out what to store for a replenishment: a reorder point needs a safety stock from 0 up to the reorder point, a
  // reorder point above 0 and a maximum above the reorder point, each a whole number when the item's unit cannot be
  // split; manual replenishment keeps no levels; field messages name quantities as {{qty:<primary>}} and the primary
  // unit as {{primaryUnit}} for the quantity field to show in the unit being entered
  replenishmentOf(levels: ReplenishmentLevels, allowsDecimal: boolean): Replenishment {
    if (levels.replenishment === ReplenishmentMethodValues.MANUAL) {
      return { replenishment: levels.replenishment, safetyStock: null, reorderPoint: null, maxStock: null };
    }
    const errors = this.replenishmentErrors(levels, allowsDecimal);
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Invalid Stock Levels',
        detail:
          "A reorder point needs a safety stock from 0 up to the reorder point, a reorder point above 0 and a maximum stock above the reorder point, each a whole number when the item's unit cannot be split.",
        errors,
      });
    }
    const { replenishment, safetyStock, reorderPoint, maxStock } = levels;
    return { replenishment, safetyStock, reorderPoint, maxStock };
  }

  // Stops a site carrying the item, removing its location settings there with it; refused while anything still holds
  // it there — stock on hand, an open purchase, a PO with quantity still to come, a draft stock adjustment or goods
  // receipt, or a transfer on its way in. Its history stays
  async delete(dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findAtSiteOrThrow(dto.inventoryItemId, dto.siteId);
    const blockers = this.removalBlockers(await this.repository.findUsage(existing));
    if (blockers.length > 0) {
      throw new ConflictException({ label: 'Item Still in Use at Site', detail: blockers.join(' ') });
    }
    await this.repository.deleteAtSite([existing.inventoryItemId], existing.siteId);
    this.logger.log(`Removed inventory item ${dto.inventoryItemId} from site ${existing.siteId}`);
    return { success: true, message: 'Item removed from the site.' };
  }

  // Stops the named site, else the request's site, carrying the given items, with their location settings there;
  // refused whole, naming each item and what still holds it, while the site does not carry one or anything holds one
  async deleteMany(dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    const requested = [...new Set(dto.inventoryItemIds)];
    const rows = await this.repository.findUsageOfItems(requested, dto.siteId);
    const carried = new Set(rows.map((row) => row.inventoryItemId));
    const errors = [
      ...requested
        .filter((inventoryItemId) => !carried.has(inventoryItemId))
        .map((inventoryItemId) => ({ field: `items.${inventoryItemId}`, message: 'Not carried at this site' })),
      ...rows.flatMap((row) => {
        const blockers = this.removalBlockers(row);
        return blockers.length > 0
          ? [{ field: `items.${row.inventoryItemId}`, message: `${row.name}: ${blockers.join(' ')}` }]
          : [];
      }),
    ];
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Items Still in Use at Site',
        detail: `${pluralize('selected item', errors.length, true)} can't be removed; untick them and remove the rest.`,
        errors,
      });
    }
    await this.repository.deleteAtSite(requested, dto.siteId);
    this.logger.log(`Removed ${requested.length} inventory items from a site`);
    return { success: true, message: `${pluralize('item', requested.length, true)} removed from the site.` };
  }

  // The purchasing group a reference site buys the item through, rejecting a site that does not carry it
  // What still holds an item at a site, each as a sentence; none when it can be removed
  private removalBlockers(usage: SiteItemUsage): string[] {
    const blockers: string[] = [];
    if (usage.onHand > 0) blockers.push(`The site still holds ${usage.onHand} of it on hand.`);
    if (usage.openPurchaseNumbers.length > 0) {
      blockers.push(`It is on ${this.documentList('open purchase', usage.openPurchaseNumbers)}.`);
    }
    if (usage.openPurchaseOrderNumbers.length > 0) {
      blockers.push(
        `Some of it is still to come on ${this.documentList('purchase order', usage.openPurchaseOrderNumbers)}.`,
      );
    }
    if (usage.draftAdjustmentCodes.length > 0) {
      blockers.push(`It is on ${this.documentList('draft stock adjustment', usage.draftAdjustmentCodes)}.`);
    }
    if (usage.draftReceiptNumbers.length > 0) {
      blockers.push(`It is on ${this.documentList('draft goods receipt', usage.draftReceiptNumbers)}.`);
    }
    return blockers;
  }

  private async purchasingGroupAt(inventoryItemId: string, referenceSiteId: string): Promise<string> {
    const reference = await this.repository.findByCompositeKey(inventoryItemId, referenceSiteId);
    if (reference) return reference.purchasingGroupId;
    throw new BadRequestException({
      label: 'Reference Site Does Not Carry the Item',
      detail: 'The reference site does not carry this item. Pick a site that does.',
      errors: [{ field: 'referenceSiteId', message: 'Does not carry this item' }],
    });
  }

  // Names documents by kind and number, e.g. open purchases "PUR-1", "PUR-2"
  private documentList(kind: string, numbers: string[]): string {
    return `${pluralize(kind, numbers.length)} ${numbers.map((number) => `"${number}"`).join(', ')}`;
  }

  // The level fields a reorder point leaves wrong, each with a message for its quantity field; none for manual
  // replenishment
  private replenishmentErrors(levels: ReplenishmentLevels, allowsDecimal: boolean): FieldError[] {
    if (levels.replenishment === ReplenishmentMethodValues.MANUAL) return [];
    const { safetyStock, reorderPoint, maxStock } = levels;
    const errors: FieldError[] = [];
    if (safetyStock > reorderPoint) {
      errors.push({ field: 'safetyStock', message: `Must be at most the reorder point ({{qty:${reorderPoint}}})` });
    }
    if (reorderPoint <= 0) errors.push({ field: 'reorderPoint', message: 'Must be more than 0' });
    if (maxStock < reorderPoint) {
      errors.push({ field: 'maxStock', message: `Must be at least the reorder point ({{qty:${reorderPoint}}})` });
    }
    if (!allowsDecimal) {
      for (const [field, level] of Object.entries({ safetyStock, reorderPoint, maxStock })) {
        if (!Number.isInteger(level)) errors.push({ field, message: 'Must come to a whole number of {{primaryUnit}}' });
      }
    }
    return errors;
  }

  // One message for a bulk row's level errors, each named by its level, quantities and the unit spelled out in the
  // item's primary unit, e.g. "Maximum stock: Must be at least the reorder point (20 tab)"
  private rowLevelMessage(errors: FieldError[], uomSymbol: string): string {
    return errors
      .map(({ field, message }) => {
        const plain = message
          .replace(/\{\{qty:([^}]+)\}\}/g, `$1 ${uomSymbol}`)
          .replaceAll('{{primaryUnit}}', uomSymbol);
        return `${InventoryItemSitesDomainService.LEVEL_LABELS[field]}: ${plain}`;
      })
      .join('; ');
  }
}
