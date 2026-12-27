import { InventoryItemSiteDto } from '@domain/inventory-item-sites/dto/entity/inventory-item-site.dto';
import type { ValuationDefaultDto } from '@domain/inventory-item-sites/dto/entity/valuation-default.dto';
import type { BlockSiteItemDto } from '@domain/inventory-item-sites/dto/request/block-site-item.dto';
import type { CreateSiteItemDto } from '@domain/inventory-item-sites/dto/request/create-site-item.dto';
import type { ReplenishmentDto } from '@domain/inventory-item-sites/dto/request/replenishment.dto';
import type { SiteItemRefDto } from '@domain/inventory-item-sites/dto/request/site-item-ref.dto';
import { InventoryItemSitesDomainService } from '@domain/inventory-item-sites/services/inventory-item-sites.service';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { ValuationSettingsDomainService } from '@domain/stock-valuation/services/valuation-settings.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { TableFilters } from '@vritti/api-sdk/data-table';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { toSiteStockDisplay } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';
import type { ItemStockBySiteViewDto } from '../dto/entity/item-stock-by-site-view.dto';

@Injectable()
export class LeInventoryItemSitesService {
  constructor(
    private readonly siteItemsService: InventoryItemSitesDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
    private readonly valuationSettingsService: ValuationSettingsDomainService,
  ) {}

  // Adds the item to one of the legal entity's sites with how it is replenished and valued there, bought by the given
  // purchasing group, else the reference site's, else the organization's default
  async create(dto: CreateSiteItemDto, headers: NatsHeaders): Promise<CreateResponseDto<InventoryItemSiteDto>> {
    if (dto.purchasingGroupId)
      await this.purchasingGroupsService.requireAssignable(dto.purchasingGroupId, 'purchasingGroupId');
    const defaultGroup = await this.purchasingGroupsService.findOrCreateDefault();
    const settings = await this.valuationSettingsService.find(headers.legalEntityId);
    const entity = await this.siteItemsService.create(dto, defaultGroup.id, {
      defaultPriceControl: settings.defaultPriceControl,
      currencyCode: headers.leCurrencyCode,
    });
    return { success: true, message: 'Item added to the site.', data: InventoryItemSiteDto.from(entity) };
  }

  // Changes how one of the legal entity's sites replenishes the item
  update(dto: ReplenishmentDto): Promise<SuccessResponseDto> {
    return this.siteItemsService.update(dto);
  }

  // Stops one of the legal entity's sites buying the item, with why
  block(dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    return this.siteItemsService.block(dto);
  }

  // Lets one of the legal entity's sites buy the item again
  unblock(dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    return this.siteItemsService.unblock(dto);
  }

  // The legal entity's sites that carry the item, with the stock each holds by location and whether each passes the
  // table's status filter, each primary-unit quantity also expressed in the item's display unit
  async findStockBySite(
    inventoryItemId: string,
    filters: TableFilters,
    leCurrencyCode: CurrencyCode,
  ): Promise<ItemStockBySiteViewDto> {
    const { rows, sitesNotCarryingMatch } = await this.siteItemsService.findStockBySite(
      inventoryItemId,
      filters,
      leCurrencyCode,
    );
    return {
      rows: rows.map(({ displayUnitRatios, ...row }) => ({
        ...row,
        display: toSiteStockDisplay(row, (qty) =>
          this.uomConversionsService.toDisplayUomQuantity(qty, displayUnitRatios),
        ),
      })),
      sitesNotCarryingMatch,
    };
  }

  // The legal entity's sites that already carry the item
  findSiteIds(inventoryItemId: string): Promise<string[]> {
    return this.siteItemsService.findSiteIdsForItem(inventoryItemId);
  }

  // Returns the price control an item added to one of the legal entity's sites starts with
  async findValuationDefault(legalEntityId: string): Promise<ValuationDefaultDto> {
    const { defaultPriceControl } = await this.valuationSettingsService.find(legalEntityId);
    return { defaultPriceControl };
  }

  // Removes the item from one of the legal entity's sites
  delete(dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    return this.siteItemsService.delete(dto);
  }
}
