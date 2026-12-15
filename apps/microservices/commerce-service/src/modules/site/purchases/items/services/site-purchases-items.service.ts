import type { PurchaseItemFacets } from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import type { BulkCreateSitePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-create-site-purchase-items.dto';
import type { BulkDeletePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-delete-purchase-items.dto';
import type { CreateSitePurchaseItemDto } from '@domain/purchase-items/dto/request/create-site-purchase-item.dto';
import type { UpdateSitePurchaseItemDto } from '@domain/purchase-items/dto/request/update-site-purchase-item.dto';
import { PurchaseItemsDomainRepository } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import type { PurchaseItemAllocationRowDto } from '@/modules/purchasing-org/purchases/items/allocations/dto/entity/purchase-item-allocation-row.dto';
import { PurchasesAllocationsService } from '@/modules/purchasing-org/purchases/items/allocations/services/purchases-allocations.service';
import type { PurchaseItemCandidateRowDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-candidate-row.dto';
import type { PurchaseItemRowDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-row.dto';
import type { PurchaseItemSiteStockDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-site-stock.dto';
import type {
  PurchaseItemCountsDto,
  PurchaseItemDocumentDto,
  PurchaseItemProgressDto,
  PurchaseItemViewDto,
} from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-view.dto';
import { PurchasesItemsService } from '@/modules/purchasing-org/purchases/items/root/services/purchases-items.service';

@Injectable()
export class SitePurchasesItemsService {
  private readonly logger = new Logger(SitePurchasesItemsService.name);

  constructor(
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly purchasingOrgItemsService: PurchasesItemsService,
    private readonly purchasingOrgAllocationsService: PurchasesAllocationsService,
  ) {}

  // Adds an item the site carries and may buy to a purchase it raised, for the purchasing group that buys the item there,
  // refusing one the purchase already has
  async create(dto: CreateSitePurchaseItemDto, siteId: string): Promise<CreateResponseDto<{ id: string }>> {
    const purchase = await this.ownPurchaseOrThrow(dto.id, siteId);
    const purchasingGroupId = await this.purchasingOrgItemsService.purchasingGroupForItem(
      siteId,
      dto.inventoryItemId,
      undefined,
    );
    const item = await this.itemsService.add(
      purchase,
      {
        inventoryItemId: dto.inventoryItemId,
        siteId,
        primaryQty: dto.primaryQty,
        neededBy: dto.neededBy,
        notes: dto.notes,
      },
      purchasingGroupId,
    );
    this.logger.log(`site.purchases.items.create — ${purchase.purchaseNumber}, item: ${dto.inventoryItemId}`);
    return { success: true, message: `Item added to "${purchase.purchaseNumber}".`, data: { id: item.id } };
  }

  // Adds the picked items to a purchase the site raised in one go, each a new line for the purchasing group that buys it
  // there; refused whole, naming every item that cannot be added and why
  async bulkCreate(dto: BulkCreateSitePurchaseItemsDto, siteId: string): Promise<CreateResponseDto<{ added: number }>> {
    const purchase = await this.ownPurchaseOrThrow(dto.id, siteId);
    const lines = await this.purchasingOrgItemsService.linesForSite(purchase, siteId, dto.items, {
      purchasingGroupId: undefined,
      callerGroupIds: undefined,
    });
    const items = await this.itemsService.addMany(purchase, siteId, lines);
    this.logger.log(`site.purchases.items.bulkCreate — ${purchase.purchaseNumber}, ${items.length} items`);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} added to "${purchase.purchaseNumber}".`,
      data: { added: items.length },
    };
  }

  // Changes the quantity, needed-by date or note of an item on a purchase the site raised, while the purchasing
  // organization has not allocated or released it
  async update(dto: UpdateSitePurchaseItemDto, siteId: string): Promise<SuccessResponseDto> {
    const purchase = await this.ownPurchaseOrThrow(dto.id, siteId);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, dto.itemId);
    this.itemsService.assertNotSourced([item]);
    await this.itemsService.update(purchase, item, dto);
    return { success: true, message: `"${item.inventoryItemName}" updated on "${purchase.purchaseNumber}".` };
  }

  // Returns one item of a purchase the site sees, as its own page shows it
  findById(id: string, itemId: string): Promise<PurchaseItemViewDto> {
    return this.purchasingOrgItemsService.findById(id, itemId);
  }

  // Returns one page of the site's items on a purchase with how far each has got
  findForTable(id: string, state: TableState): Promise<{ result: PurchaseItemRowDto[]; count: number }> {
    return this.purchasingOrgItemsService.findForTable(id, state);
  }

  // Returns one page of the items the site carries that a purchase it raised does not hold yet, to add from
  async findCandidatesTable(
    id: string,
    siteId: string,
    sites: NatsSiteContext[],
    state: TableState,
  ): Promise<{ result: PurchaseItemCandidateRowDto[]; count: number }> {
    const purchase = await this.ownPurchaseOrThrow(id, siteId);
    const site = this.purchasesRepository.requireSiteOf(sites, siteId);
    return this.purchasingOrgItemsService.findCandidatesAtSite(purchase, site, null, state);
  }

  // Returns one page of an item's allocations to suppliers, as the purchasing organization made them
  findAllocationsTable(
    id: string,
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemAllocationRowDto[]; count: number }> {
    return this.purchasingOrgAllocationsService.findForItemTable(id, itemId, state);
  }

  // Returns one page of the document lines that move an item: its PO lines and the deliveries, receipts and invoices on
  // them
  findDocumentsTable(
    id: string,
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemDocumentDto[]; count: number }> {
    return this.purchasingOrgItemsService.findDocumentsTable(id, itemId, state);
  }

  // Counts the site's items on a purchase in each bucket of the items table
  findFacets(id: string): Promise<PurchaseItemFacets> {
    return this.purchasingOrgItemsService.findFacets(id);
  }

  // Counts what an item's page lists: its allocations, quotes and document lines
  findCounts(id: string, itemId: string): Promise<PurchaseItemCountsDto> {
    return this.purchasingOrgItemsService.findCounts(id, itemId);
  }

  // Returns how far an item has got, in all and per supplier
  findProgress(id: string, itemId: string): Promise<PurchaseItemProgressDto> {
    return this.purchasingOrgItemsService.findProgress(id, itemId);
  }

  // Returns how the site carries an item and the stock it holds of it, or null while it does not carry it
  findSiteStock(id: string, itemId: string, sites: NatsSiteContext[]): Promise<PurchaseItemSiteStockDto | null> {
    return this.purchasingOrgItemsService.findSiteStock(id, itemId, sites);
  }

  // Removes an item from a purchase the site raised, while the purchasing organization has not allocated or released it
  async delete(id: string, itemId: string, siteId: string): Promise<SuccessResponseDto> {
    const purchase = await this.ownPurchaseOrThrow(id, siteId);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId);
    this.itemsService.assertNotSourced([item]);
    await this.itemsService.remove(purchase, item);
    return { success: true, message: `"${item.inventoryItemName}" removed from "${purchase.purchaseNumber}".` };
  }

  // Removes the selected items from a purchase the site raised in one go; refused whole when any is not on it, or is
  // allocated or released
  async bulkDelete(dto: BulkDeletePurchaseItemsDto, siteId: string): Promise<SuccessResponseDto> {
    const purchase = await this.ownPurchaseOrThrow(dto.id, siteId);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    this.itemsService.assertNotSourced(items);
    await this.itemsService.removeMany(purchase, items);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} removed from "${purchase.purchaseNumber}".`,
    };
  }

  // Loads a purchase the site sees, refusing one it did not raise
  private async ownPurchaseOrThrow(id: string, siteId: string): Promise<PurchaseRow> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    this.purchasesService.assertRaisedBySite(purchase, siteId);
    return purchase;
  }
}
