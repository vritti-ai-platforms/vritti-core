import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { InventoryItemSitesDomainService } from '@domain/inventory-item-sites/services/inventory-item-sites.service';
import { InventoryItemDto } from '@domain/inventory-items/dto/entity/inventory-item.dto';
import type { PurchaseCandidateRow } from '@domain/inventory-items/repositories/inventory-items.repository';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseItemFacets } from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import type { BulkCreatePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-create-purchase-items.dto';
import type { BulkDeletePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-delete-purchase-items.dto';
import type { CreatePurchaseItemDto } from '@domain/purchase-items/dto/request/create-purchase-item.dto';
import type { UpdatePurchaseItemDto } from '@domain/purchase-items/dto/request/update-purchase-item.dto';
import {
  type PurchaseItemProgressRow,
  PurchaseItemsDomainRepository,
  type QuotingScope,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchaseSuppliersDomainService } from '@domain/purchase-suppliers/services/purchase-suppliers.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { UnitRatioDto } from '@domain/uom-conversions/dto/entity/unit-ratio.dto';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, type CurrencyCode } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';
import { ReplenishmentMethodValues, SiteItemStatusValues } from '@/db/schema';
import { toSiteStockDisplay } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';
import { PurchasesQuotationsService } from '../../../quotations/services/purchases-quotations.service';
import type { PurchaseItemCandidateRowDto } from '../dto/entity/purchase-item-candidate-row.dto';
import type { PurchaseItemComparisonDto } from '../dto/entity/purchase-item-detail.dto';
import { PurchaseItemQuoteDto } from '../dto/entity/purchase-item-quote.dto';
import {
  type PurchaseItemProgressInDisplayUnit,
  PurchaseItemRowDto,
  PurchaseItemSupplierProgressDto,
} from '../dto/entity/purchase-item-row.dto';
import type { PurchaseItemSiteStockDto } from '../dto/entity/purchase-item-site-stock.dto';
import {
  PurchaseItemCountsDto,
  PurchaseItemDocumentDto,
  PurchaseItemProgressDto,
  PurchaseItemViewDto,
} from '../dto/entity/purchase-item-view.dto';
import { PurchaseSourcingAllocationDto } from '../dto/entity/purchase-sourcing-allocation.dto';

@Injectable()
export class PurchasesItemsService {
  private readonly logger = new Logger(PurchasesItemsService.name);

  constructor(
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly legsService: PurchaseSuppliersDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly inventoryItemSitesService: InventoryItemSitesDomainService,
    private readonly purchaseQuotationsService: PurchasesQuotationsService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly inventoryItemsService: InventoryItemsDomainService,
  ) {}

  // Adds an item enabled at the purchase's site to its items, refusing one the purchase already has
  async create(dto: CreatePurchaseItemDto): Promise<CreateResponseDto<{ id: string }>> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    await this.inventoryItemSitesRepository.canPurchaseAtSite(
      [dto.inventoryItemId],
      'inventoryItemId',
      purchase.siteId,
    );
    const item = await this.itemsService.add(purchase, dto);
    this.logger.log(`purchases.items.create — ${purchase.purchaseNumber}, item: ${dto.inventoryItemId}`);
    return {
      success: true,
      message: `Item added to "${purchase.purchaseNumber}".`,
      data: { id: item.id },
    };
  }

  // Adds the picked items to an open purchase in one go, each a new line with the quantity sent for it. Refused whole,
  // naming every item that cannot be added and why, so the page can flag them
  async bulkCreate(dto: BulkCreatePurchaseItemsDto): Promise<CreateResponseDto<{ added: number }>> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const ids = dto.items.map((item) => item.inventoryItemId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each item can be sent only once.');
    const rows = await this.inventoryItemsService.findPurchaseCandidatesByIds(
      { siteId: purchase.siteId, purchaseId: purchase.id },
      ids,
    );

    const errors: { field: string; message: string }[] = [];
    const found = new Map(rows.map((row) => [row.id, row]));
    const missing = ids.filter((id) => !found.has(id));
    const held = new Set(await this.purchaseItemsRepository.findOnPurchaseItemIds(purchase.id, missing));
    const lines = dto.items.flatMap(({ inventoryItemId, primaryQty }) => {
      const field = `items.${inventoryItemId}`;
      const row = found.get(inventoryItemId);
      if (!row) {
        errors.push({
          field,
          message: held.has(inventoryItemId) ? 'Already on this purchase' : 'Not carried at this site',
        });
        return [];
      }
      if (row.siteItemStatus !== SiteItemStatusValues.ACTIVE) {
        errors.push({ field, message: 'Purchasing blocked' });
        return [];
      }
      if (!row.uomAllowDecimal && !Number.isInteger(primaryQty)) {
        errors.push({ field, message: 'Whole units only' });
        return [];
      }
      return [{ inventoryItemId, inventoryItemName: row.name, primaryQty }];
    });
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', errors.length, true)} cannot be added; fix or untick them and add again.`,
        errors,
      });
    }

    const items = await this.itemsService.addMany(purchase, lines);
    this.logger.log(`purchases.items.bulkCreate — ${purchase.purchaseNumber}, ${items.length} items`);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} added to "${purchase.purchaseNumber}".`,
      data: { added: items.length },
    };
  }

  // Changes a purchase item's quantity, needed-by date or note
  async update(dto: UpdatePurchaseItemDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, dto.itemId);
    await this.itemsService.update(purchase, item, dto);
    return { success: true, message: `"${item.inventoryItemName}" updated on "${purchase.purchaseNumber}".` };
  }

  // Returns one purchase item as its own page shows it: the item with its category and tax class and what stops it being
  // bought at the purchase's site
  async findById(id: string, itemId: string): Promise<PurchaseItemViewDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findViewOnPurchaseOrThrow(purchase.id, itemId, purchase.siteId);
    return PurchaseItemViewDto.fromView(
      item,
      this.uomConversionsService.toDisplayUomQuantities(
        { primaryQty: item.primaryQty, allocatedPrimaryQty: new Decimal(item.allocatedPrimaryQty).toNumber() },
        item.displayUnitRatios,
      ),
    );
  }

  // Returns one page of a purchase's items with how far each has got, filtered by the bucket the table is on
  async findForTable(id: string, state: TableState): Promise<{ result: PurchaseItemRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const { result, count } = await this.itemsService.findForTable(purchase, this.quotingScopeOf(purchase), state);
    return { result: result.map((row) => PurchaseItemRowDto.fromRow(row, this.progressInDisplayUnit(row))), count };
  }

  // Returns one page of a purchase's candidates — the items its site carries that it does not hold yet — each with its
  // stock there, what is on order, the suggested quantity up to its maximum and the units it can be entered in
  async findCandidatesForTable(
    id: string,
    state: TableState,
    leCurrencyCode: CurrencyCode,
  ): Promise<{ result: PurchaseItemCandidateRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const page = await this.inventoryItemsService.findPurchaseCandidatesForTable(
      { siteId: purchase.siteId, purchaseId: purchase.id },
      state,
    );
    const units = await this.unitsOf(page.result);
    return {
      result: page.result.map((row) => this.toCandidateRow(row, units.get(row.id) ?? [], leCurrencyCode)),
      count: page.count,
    };
  }

  // Returns one page of the document lines that move a purchase item: its PO lines and the deliveries, receipts and
  // invoices on them
  async findDocumentsTable(
    id: string,
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemDocumentDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const ratios = await this.purchaseItemsRepository.findDisplayUnitRatiosOrThrow(purchase.id, itemId);
    const { result, count } = await this.itemsService.findDocumentsForTable(itemId, state);
    return {
      result: result.map((row) =>
        PurchaseItemDocumentDto.from(
          row,
          this.uomConversionsService.toDisplayUomQuantities({ primaryQty: row.primaryQty }, ratios),
        ),
      ),
      count,
    };
  }

  // Counts a purchase's items in each bucket of the items table
  async findFacets(id: string): Promise<PurchaseItemFacets> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    return this.itemsService.findFacets(purchase, this.quotingScopeOf(purchase));
  }

  // Returns one page of a purchase's items, each with the quotation lines that quote it, cheapest per primary unit
  // first, and its allocations
  async findComparison(id: string, state: TableState): Promise<{ result: PurchaseItemComparisonDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const page = await this.itemsService.findForTable(purchase, this.quotingScopeOf(purchase), state);
    const itemIds = page.result.map((item) => item.id);
    const [allocations, quotations] = await Promise.all([
      this.describeAllocations(purchase, itemIds),
      this.purchaseQuotationsService.findForItems(purchase, itemIds),
    ]);
    return {
      result: page.result.map((item) => ({
        item: PurchaseItemRowDto.fromRow(item, this.progressInDisplayUnit(item)),
        quotes: PurchaseItemQuoteDto.forItem(quotations, item.id),
        allocations: allocations.filter((allocation) => allocation.purchaseItemId === item.id),
      })),
      count: page.count,
    };
  }

  // Counts what a purchase item's page lists: its allocations, quotes and document lines
  async findCounts(id: string, itemId: string): Promise<PurchaseItemCountsDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    return PurchaseItemCountsDto.from(await this.purchaseItemsRepository.findCountsOrThrow(purchase.id, itemId));
  }

  // Returns how far a purchase item has got in primary units, in all and per supplier
  async findProgress(id: string, itemId: string): Promise<PurchaseItemProgressDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const progress = await this.purchaseItemsRepository.findProgressOrThrow(purchase.id, itemId);
    return PurchaseItemProgressDto.from(progress, this.progressInDisplayUnit(progress));
  }

  // Returns how the purchase's site carries the item and the stock it holds there, valued in the legal entity's currency;
  // null while the site does not carry it
  async findSiteStock(
    id: string,
    itemId: string,
    leCurrencyCode: CurrencyCode,
  ): Promise<PurchaseItemSiteStockDto | null> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId);
    const stock = await this.inventoryItemSitesService.findStockAtSite(
      item.inventoryItemId,
      purchase.siteId,
      leCurrencyCode,
    );
    if (!stock) return null;
    const { displayUnitRatios, ...rest } = stock;
    return {
      ...rest,
      display: toSiteStockDisplay(stock, (qty) =>
        this.uomConversionsService.toDisplayUomQuantity(qty, displayUnitRatios),
      ),
    };
  }

  // Removes an item from a purchase's items
  async delete(id: string, itemId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId);
    await this.itemsService.remove(purchase, item);
    return { success: true, message: `"${item.inventoryItemName}" removed from "${purchase.purchaseNumber}".` };
  }

  // Removes the selected items from an open purchase in one go; refused whole when any is not on it or is allocated
  async bulkDelete(dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    await this.itemsService.removeMany(purchase, items);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} removed from "${purchase.purchaseNumber}".`,
    };
  }

  // Shapes a candidate the way the site stock table shows an item, with what is on order, up to its maximum and its units
  private toCandidateRow(
    row: PurchaseCandidateRow,
    units: UnitRatioDto[],
    leCurrencyCode: CurrencyCode,
  ): PurchaseItemCandidateRowDto {
    const upToMax = this.upToMaxOf(row);
    const onOrder = new Decimal(row.onPoPrimaryQty).plus(row.requestedPrimaryQty).toNumber();
    const upToMaxPrimaryQty = upToMax === null ? null : Decimal.max(upToMax, 0).toNumber();
    const toDisplay = (qty: number) => this.uomConversionsService.toDisplayUomQuantity(qty, row.displayUnitRatios);
    return {
      ...InventoryItemDto.from(row),
      atSite: true,
      siteItemStatus: row.siteItemStatus,
      blockedReason: row.blockedReason,
      replenishment: row.replenishment,
      reorderPoint: row.reorderPoint,
      safetyStock: row.safetyStock,
      maxStock: row.maxStock,
      onHand: row.onHand,
      stockValue: CurrencyAmountDto.from(row.stockValue, leCurrencyCode),
      stockStatus: row.stockStatus,
      locations: row.locations,
      display: {
        ...toSiteStockDisplay(row, toDisplay),
        onPo: toDisplay(row.onPoPrimaryQty),
        requested: toDisplay(row.requestedPrimaryQty),
        onOrder: toDisplay(onOrder),
        upToMax: upToMaxPrimaryQty === null ? null : toDisplay(upToMaxPrimaryQty),
      },
      onPoPrimaryQty: row.onPoPrimaryQty,
      requestedPrimaryQty: row.requestedPrimaryQty,
      onOrderPrimaryQty: onOrder,
      upToMaxPrimaryQty,
      fillPrimaryQty: this.fillOf(row, units),
      units,
    };
  }

  // Maximum stock less on hand and on order; null for an item without stock levels
  private upToMaxOf(row: PurchaseCandidateRow): Decimal | null {
    if (row.replenishment !== ReplenishmentMethodValues.REORDER_POINT || row.maxStock === null) return null;
    return new Decimal(row.maxStock).minus(row.onHand).minus(row.onPoPrimaryQty).minus(row.requestedPrimaryQty);
  }

  // What "Fill to max" adds: up to the maximum in whole display units, never past it, at least one display unit — whole
  // primary units when the item's unit cannot be split; null when nothing is needed or there are no levels
  private fillOf(row: PurchaseCandidateRow, units: UnitRatioDto[]): number | null {
    const upToMax = this.upToMaxOf(row);
    if (upToMax === null || upToMax.lte(0)) return null;
    const display = units.find((unit) => unit.uomId === row.displayUomId);
    const perDisplayUnit = display ? new Decimal(display.primaryUomQty).div(display.uomQty) : new Decimal(1);
    const fill = Decimal.max(upToMax.div(perDisplayUnit).floor(), 1).times(perDisplayUnit);
    return (row.uomAllowDecimal ? fill.toDecimalPlaces(3) : Decimal.max(fill.floor(), 1)).toNumber();
  }

  // The units each candidate's quantity can be entered in, with their ratios to its primary unit, keyed by item
  private async unitsOf(rows: PurchaseCandidateRow[]): Promise<Map<string, UnitRatioDto[]>> {
    const allowed = await this.inventoryItemsService.findAllowedUomIdsForItems(rows.map((row) => row.id));
    return this.uomConversionsService.findUnitRatiosForItems(
      rows.map((row) => ({
        inventoryItemId: row.id,
        primaryUomId: row.uomId,
        uomIds: allowed.get(row.id) ?? [row.uomId],
      })),
    );
  }

  // Where the purchase's quotations count from: its site, valid today
  private quotingScopeOf(purchase: PurchaseRow): QuotingScope {
    return { siteId: purchase.siteId, onDate: formatISO(new Date(), { representation: 'date' }) };
  }

  // Expresses how far a purchase item has got, in all and per supplier, in the item's display unit
  private progressInDisplayUnit(row: PurchaseItemProgressRow): PurchaseItemProgressInDisplayUnit {
    const ratios = row.displayUnitRatios;
    return {
      display: this.uomConversionsService.toDisplayUomQuantities(
        _.pick(row, [
          'primaryQty',
          'allocatedPrimaryQty',
          'orderedPrimaryQty',
          'inTransitPrimaryQty',
          'receivedPrimaryQty',
          'invoicedPrimaryQty',
        ]),
        ratios,
      ),
      suppliers: row.suppliers.map((supplier) =>
        PurchaseItemSupplierProgressDto.from(
          supplier,
          this.uomConversionsService.toDisplayUomQuantities(
            _.pick(supplier, ['allocated', 'ordered', 'inTransit', 'received', 'invoiced']),
            ratios,
          ),
        ),
      ),
    };
  }

  // Shapes the allocations of the given items with the supplier and state of each one's leg and whether it may change
  private async describeAllocations(
    purchase: PurchaseRow,
    purchaseItemIds: string[],
  ): Promise<PurchaseSourcingAllocationDto[]> {
    const [allocations, legs] = await Promise.all([
      this.allocationsService.findByItemIds(purchaseItemIds),
      this.legsService.findByPurchaseId(purchase.id),
    ]);
    const legsById = _.keyBy(legs, 'id');
    return allocations.map((allocation) => {
      const leg = legsById[allocation.purchaseSupplierId];
      return PurchaseSourcingAllocationDto.fromAllocation(
        allocation,
        leg,
        this.allocationsService.isEditable(purchase, leg),
      );
    });
  }
}
