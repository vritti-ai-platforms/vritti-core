import { InventoryItemSiteDto } from '@domain/inventory-item-sites/dto/entity/inventory-item-site.dto';
import type { ValuationDefaultDto } from '@domain/inventory-item-sites/dto/entity/valuation-default.dto';
import type { BlockSiteItemDto } from '@domain/inventory-item-sites/dto/request/block-site-item.dto';
import type { BulkBlockSiteItemsDto } from '@domain/inventory-item-sites/dto/request/bulk-block-site-items.dto';
import type { BulkCreateSiteItemsDto } from '@domain/inventory-item-sites/dto/request/bulk-create-site-items.dto';
import type { BulkSetSiteItemsPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/bulk-set-site-items-purchasing-group.dto';
import type { BulkSiteItemsDto } from '@domain/inventory-item-sites/dto/request/bulk-site-items.dto';
import type { CreateSiteItemDto } from '@domain/inventory-item-sites/dto/request/create-site-item.dto';
import type { ReplenishmentDto } from '@domain/inventory-item-sites/dto/request/replenishment.dto';
import type { SiteItemRefDto } from '@domain/inventory-item-sites/dto/request/site-item-ref.dto';
import { InventoryItemSitesDomainService } from '@domain/inventory-item-sites/services/inventory-item-sites.service';
import type { LegalEntityValuation } from '@domain/inventory-item-sites/services/starting-valuation';
import type { InventoryItemDetailDto } from '@domain/inventory-items/dto/entity/inventory-item-detail.dto';
import type { SiteInventoryItemCountsDto } from '@domain/inventory-items/dto/entity/site-inventory-item-counts.dto';
import type { SiteItemCandidateRowDto } from '@domain/inventory-items/dto/entity/site-item-candidate-row.dto';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { ValuationSettingsDomainService } from '@domain/stock-valuation/services/valuation-settings.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { toSiteStockDisplay } from '../dto/entity/site-stock-display.dto';
import type { SiteStockTableRowDto } from '../dto/entity/site-stock-table-row.dto';

@Injectable()
export class SiteInventoryItemsService {
  private readonly logger = new Logger(SiteInventoryItemsService.name);

  constructor(
    private readonly siteItemsService: InventoryItemSitesDomainService,
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
    private readonly valuationSettingsService: ValuationSettingsDomainService,
  ) {}

  // Adds an item to the current site with how it is replenished here, bought by the given purchasing group, else the
  // organization's default
  async addToSite(dto: CreateSiteItemDto, headers: NatsHeaders): Promise<CreateResponseDto<InventoryItemSiteDto>> {
    this.logger.log(`addToSite — inventoryItemId=${dto.inventoryItemId}`);
    if (dto.purchasingGroupId)
      await this.purchasingGroupsService.requireAssignable(dto.purchasingGroupId, 'purchasingGroupId');
    const defaultGroup = await this.purchasingGroupsService.findOrCreateDefault();
    const entity = await this.siteItemsService.create(
      { ...dto, siteId: undefined },
      defaultGroup.id,
      await this.legalEntityValuation(headers),
    );
    return { success: true, message: 'Item added to this site.', data: InventoryItemSiteDto.from(entity) };
  }

  // Adds the picked items to the current site, each with how it is restocked here, bought by the chosen purchasing
  // group, else the organization's default; refused whole, naming each item that cannot be added
  async bulkAddToSite(dto: BulkCreateSiteItemsDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`bulkAddToSite — ${dto.items.length} selected`);
    const group = dto.purchasingGroupId
      ? await this.purchasingGroupsService.requireAssignable(dto.purchasingGroupId, 'purchasingGroupId')
      : await this.purchasingGroupsService.findOrCreateDefault();
    return this.siteItemsService.createMany(dto.items, group.id, await this.legalEntityValuation(headers));
  }

  // Changes how the current site replenishes an item
  updateReplenishment(dto: ReplenishmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`updateReplenishment — inventoryItemId=${dto.inventoryItemId}`);
    return this.siteItemsService.update({ ...dto, siteId: undefined });
  }

  // Stops the current site buying an item, with why
  block(dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`block — inventoryItemId=${dto.inventoryItemId}`);
    return this.siteItemsService.block({ ...dto, siteId: undefined });
  }

  // Stops the current site buying the ticked items, with one reason for all
  bulkBlock(dto: BulkBlockSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`bulkBlock — ${dto.inventoryItemIds.length} selected`);
    return this.siteItemsService.blockMany({ inventoryItemIds: dto.inventoryItemIds, reason: dto.reason });
  }

  // Lets the current site buy an item again
  unblock(inventoryItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`unblock — inventoryItemId=${inventoryItemId}`);
    return this.siteItemsService.unblock({ inventoryItemId });
  }

  // Lets the current site buy the ticked items again where it has blocked them
  bulkUnblock(dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`bulkUnblock — ${dto.inventoryItemIds.length} selected`);
    return this.siteItemsService.unblockMany({ inventoryItemIds: dto.inventoryItemIds });
  }

  // Sets one active purchasing group on the ticked items the current site carries; the others are skipped
  async bulkSetPurchasingGroup(dto: BulkSetSiteItemsPurchasingGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`bulkSetPurchasingGroup — ${dto.inventoryItemIds.length} selected`);
    const group = await this.purchasingGroupsService.requireAssignable(dto.purchasingGroupId, 'purchasingGroupId');
    return this.siteItemsService.setPurchasingGroupMany(dto.inventoryItemIds, group);
  }

  // Returns a single master inventory item by ID (shared detail)
  findById(id: string): Promise<InventoryItemDetailDto> {
    return this.inventoryItemsService.findById(id);
  }

  // Every master item with how the current site carries it and the stock it holds here by location, each primary-unit
  // quantity also expressed in the item's display unit
  async findForStockTable(
    state: TableState,
    leCurrencyCode: CurrencyCode,
  ): Promise<{ result: SiteStockTableRowDto[]; count: number }> {
    const { result, count } = await this.inventoryItemsService.findForSiteStockTable(state, leCurrencyCode);
    return {
      result: result.map(({ displayUnitRatios, ...row }) => ({
        ...row,
        display: toSiteStockDisplay(row, (qty) =>
          this.uomConversionsService.toDisplayUomQuantity(qty, displayUnitRatios),
        ),
      })),
      count,
    };
  }

  // The organization's items the current site does not carry yet, to add from
  findCandidatesForTable(state: TableState): Promise<{ result: SiteItemCandidateRowDto[]; count: number }> {
    return this.inventoryItemsService.findSiteCandidatesForTable(state);
  }

  // Counts the rows each tab of the item's detail page lists at the current site
  findCounts(id: string): Promise<SiteInventoryItemCountsDto> {
    return this.inventoryItemsService.findSiteCounts(id);
  }

  // How the current site carries an item, or null while it does not; RLS narrows the item's rows to this site
  async findSiteItem(inventoryItemId: string): Promise<InventoryItemSiteDto | null> {
    const siteItem = await this.siteItemsService.findWithGroup(inventoryItemId);
    return siteItem ? InventoryItemSiteDto.from(siteItem) : null;
  }

  // Removes an item from the current site, refused while it is held or on an open purchase or purchase order here
  removeFromSite(dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`removeFromSite — inventoryItemId=${dto.inventoryItemId}`);
    return this.siteItemsService.delete({ inventoryItemId: dto.inventoryItemId });
  }

  // Removes the selected items from the current site, refused whole while any of them is held or on an open purchase or
  // purchase order here
  bulkRemoveFromSite(dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`bulkRemoveFromSite — ${dto.inventoryItemIds.length} selected`);
    return this.siteItemsService.deleteMany({ inventoryItemIds: dto.inventoryItemIds });
  }

  // Returns the price control an item added to the current site starts with
  async findValuationDefault(headers: NatsHeaders): Promise<ValuationDefaultDto> {
    this.logger.log('findValuationDefault');
    const { defaultPriceControl } = await this.legalEntityValuation(headers);
    return { defaultPriceControl };
  }

  // How the request's legal entity values what its sites start to carry, in its currency
  private async legalEntityValuation(headers: NatsHeaders): Promise<LegalEntityValuation> {
    const settings = await this.valuationSettingsService.find(headers.legalEntityId);
    return { defaultPriceControl: settings.defaultPriceControl, currencyCode: headers.leCurrencyCode };
  }
}
