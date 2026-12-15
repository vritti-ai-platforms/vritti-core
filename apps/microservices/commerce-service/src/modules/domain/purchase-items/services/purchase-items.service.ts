import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, ForbiddenException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import {
  allocationRowBucketCondition,
  inventoryItems,
  type Purchase,
  type PurchaseItem,
  type PurchaseItemBucket,
  PurchaseItemBucketValues,
  PurchaseStatusValues,
  purchaseItemAllocations,
  purchaseItemBucketCondition,
  purchaseItemDocuments,
  purchaseItemProgress,
  purchaseItems,
  purchases,
} from '@/db/schema';
import { PurchaseItemDto } from '../dto/entity/purchase-item.dto';
import type { PurchaseItemFacets } from '../dto/entity/purchase-item-table-row.dto';
import type { PurchaseItemFieldsDto } from '../dto/request/purchase-item-fields.dto';
import type { UpdatePurchaseItemDto } from '../dto/request/update-purchase-item.dto';
import {
  type PurchaseItemDocumentRow,
  type PurchaseItemListRow,
  type PurchaseItemRow,
  PurchaseItemsDomainRepository,
  type PurchaseItemTableRow,
  type QuotingScope,
} from '../repositories/purchase-items.repository';

export type ItemsPurchase = Pick<Purchase, 'id' | 'purchaseNumber' | 'status' | 'siteId'>;

export interface PurchaseItemLine {
  inventoryItemId: string;
  inventoryItemName: string;
  primaryQty: number;
  purchasingGroupId: string;
}

export type QuotedPurchase = Pick<Purchase, 'id' | 'quotationsRequired' | 'minQuotations'>;

@Injectable()
export class PurchaseItemsDomainService {
  private readonly logger = new Logger(PurchaseItemsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    inventoryItemCode: { column: inventoryItems.sku, type: 'string' },
  };

  private static readonly ITEM_LIST_FIELD_MAP: FieldMap = {
    bucket: {
      expression: (value) => allocationRowBucketCondition(String(value) as PurchaseItemBucket),
      type: 'string',
    },
    siteId: { column: purchaseItems.siteId, type: 'string' },
    purchasingGroupId: { column: purchaseItems.purchasingGroupId, type: 'string' },
    supplierId: { column: purchaseItemAllocations.supplierId, type: 'string' },
    categoryId: { column: inventoryItems.categoryId, type: 'string' },
    neededBy: { column: purchaseItems.neededBy, type: 'string' },
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
  };

  private static readonly ITEM_LIST_SEARCH_FIELD_MAP: FieldMap = {
    ...PurchaseItemsDomainService.SEARCH_FIELD_MAP,
    purchaseNumber: { column: purchases.purchaseNumber, type: 'string' },
  };

  constructor(private readonly repository: PurchaseItemsDomainRepository) {}

  // Adds an item the purchase does not have yet for the site to its items, for the purchasing group the caller resolved,
  // needed by the purchase's date unless it names its own, with the default order date its allocations take; a site's
  // purchase takes items for that site alone
  async add(purchase: ItemsPurchase, fields: PurchaseItemFieldsDto, purchasingGroupId: string): Promise<PurchaseItem> {
    this.isPurchaseOpen(purchase);
    this.assertSiteOfPurchase(purchase, fields.siteId, 'siteId');
    const existing = await this.repository.findForInventoryItem(purchase.id, fields.siteId, fields.inventoryItemId);
    if (existing) {
      throw new ConflictException({
        label: 'Item Already Added',
        detail: `"${purchase.purchaseNumber}" already has this item for this site; change its quantity there instead.`,
        errors: [{ field: 'inventoryItemId', message: 'Already on this purchase for this site' }],
      });
    }
    const item = await this.repository.create({
      purchaseId: purchase.id,
      siteId: fields.siteId,
      purchasingGroupId,
      inventoryItemId: fields.inventoryItemId,
      primaryQty: fields.primaryQty,
      neededBy: fields.neededBy ?? null,
      defaultOrderDate: fields.defaultOrderDate ?? null,
      notes: fields.notes ?? null,
    });
    this.logger.log(
      `Added item ${fields.inventoryItemId} for site ${fields.siteId} to purchase ${purchase.purchaseNumber}`,
    );
    return item;
  }

  // Adds many items for one site to an open purchase in one insert, each a line of its own; refused whole, naming each
  // item, while the purchase already holds any of them for the site, and for any other site on a site's purchase
  async addMany(purchase: ItemsPurchase, siteId: string, lines: PurchaseItemLine[]): Promise<PurchaseItem[]> {
    this.isPurchaseOpen(purchase);
    this.assertSiteOfPurchase(purchase, siteId, 'siteId');
    const held = new Set(
      await this.repository.findOnPurchaseItemIds(
        purchase.id,
        siteId,
        lines.map((line) => line.inventoryItemId),
      ),
    );
    if (held.size > 0) {
      throw new ConflictException({
        label: 'Items Already Added',
        detail: `"${purchase.purchaseNumber}" already has ${pluralize('selected item', held.size, true)} for this site; untick them and add the rest.`,
        errors: lines
          .filter((line) => held.has(line.inventoryItemId))
          .map((line) => ({ field: `items.${line.inventoryItemId}`, message: 'Already on this purchase' })),
      });
    }
    const items = await this.repository.createMany(
      lines.map((line) => ({
        purchaseId: purchase.id,
        siteId,
        purchasingGroupId: line.purchasingGroupId,
        inventoryItemId: line.inventoryItemId,
        primaryQty: line.primaryQty,
      })),
    );
    this.logger.log(`Added ${items.length} items for site ${siteId} to purchase ${purchase.purchaseNumber}`);
    return items;
  }

  // Changes a purchase item's quantity, never below what is already allocated nor once it is released, its purchasing
  // group until it is released, its needed-by date, default order date or note; null clears a date or the note; in the
  // caller's transaction when it moves allocations to a new default order date; the quantity's field message
  // names the allocated amount as {{qty:<primary>}} for the quantity field to show in the unit being entered
  async update(purchase: ItemsPurchase, item: PurchaseItemRow, dto: UpdatePurchaseItemDto): Promise<void> {
    this.isPurchaseOpen(purchase);
    const isQtyChange = dto.primaryQty !== undefined && !new Decimal(dto.primaryQty).eq(item.primaryQty);
    const isGroupChange = dto.purchasingGroupId !== undefined && dto.purchasingGroupId !== item.purchasingGroupId;
    if (isGroupChange && item.releasedAt !== null) {
      throw new ConflictException({
        label: 'Item Released',
        detail: `${item.inventoryItemName} is released for ordering; unrelease it to change its purchasing group.`,
        errors: [{ field: 'purchasingGroupId', message: 'Released for ordering' }],
      });
    }
    if (isQtyChange && item.releasedAt !== null) {
      throw new ConflictException({
        label: 'Item Released',
        detail: `${item.inventoryItemName} is released for ordering; unrelease it to change its quantity.`,
        errors: [{ field: 'primaryQty', message: 'Released for ordering' }],
      });
    }
    if (dto.primaryQty !== undefined && new Decimal(dto.primaryQty).lt(item.allocatedPrimaryQty)) {
      throw new ConflictException({
        label: 'Below Allocated',
        detail: `${item.allocatedPrimaryQty} ${item.primaryUomSymbol} of ${item.inventoryItemName} are already allocated; the quantity cannot go below that.`,
        errors: [{ field: 'primaryQty', message: `At least {{qty:${item.allocatedPrimaryQty}}}` }],
      });
    }
    await this.repository.update(item.id, {
      primaryQty: dto.primaryQty,
      purchasingGroupId: dto.purchasingGroupId,
      neededBy: dto.neededBy,
      defaultOrderDate: dto.defaultOrderDate,
      notes: dto.notes,
    });
    this.logger.log(`Updated item ${item.id} on purchase ${purchase.purchaseNumber}`);
  }

  // Sets or clears the default order date of the given items of an open purchase in one statement, in the caller's
  // transaction
  async setDefaultOrderDate(
    purchase: ItemsPurchase,
    itemIds: string[],
    defaultOrderDate: string | null,
  ): Promise<void> {
    this.isPurchaseOpen(purchase);
    await this.repository.setDefaultOrderDate(purchase.id, itemIds, defaultOrderDate);
    this.logger.log(
      `Set the default order date of ${pluralize('item', itemIds.length, true)} on purchase ${purchase.purchaseNumber}`,
    );
  }

  // Rejects acting on purchase items of a purchasing group the caller does not buy for; they can still see them
  assertCallersGroup(items: Pick<PurchaseItemRow, 'inventoryItemName' | 'isCallersGroup'>[]): void {
    const others = items.filter((item) => !item.isCallersGroup);
    if (others.length === 0) return;
    throw new ForbiddenException({
      label: 'Another Desk’s Items',
      detail: `Another purchasing group buys ${others.map((item) => item.inventoryItemName).join(', ')}; only its buyers can change these lines.`,
    });
  }

  // Rejects changing items the purchasing organization has started buying — released for ordering or allocated to a
  // supplier — naming each so the table can flag them; what a site may still change on its own purchase
  assertNotSourced(items: PurchaseItemRow[]): void {
    const sourced = items.filter((item) => item.releasedAt !== null || new Decimal(item.allocatedPrimaryQty).gt(0));
    if (sourced.length === 0) return;
    const [first] = sourced;
    throw new ConflictException({
      label: 'Being Bought',
      detail:
        sourced.length === 1
          ? `${first.inventoryItemName} is ${first.releasedAt !== null ? 'released for ordering' : 'allocated to a supplier'}; only the purchasing organization changes it now.`
          : `${pluralize('selected item', sourced.length, true)} are released or allocated; only the purchasing organization changes them now.`,
      errors: sourced.map((item) => ({
        field: `itemIds.${item.id}`,
        message: item.releasedAt !== null ? 'Released for ordering' : 'Allocated to a supplier',
      })),
    });
  }

  // Stamps the given items of an open purchase released for ordering by the user, in the caller's transaction; the caller
  // has checked each one can be ordered
  async release(purchase: ItemsPurchase, itemIds: string[], userId: string | null): Promise<void> {
    this.isPurchaseOpen(purchase);
    await this.repository.setReleased(purchase.id, itemIds, { at: new Date(), by: userId });
    this.logger.log(`Released ${pluralize('item', itemIds.length, true)} on purchase ${purchase.purchaseNumber}`);
  }

  // Clears the release of the given items of an open purchase, in the caller's transaction; the caller has taken them off
  // their draft POs
  async unrelease(purchase: ItemsPurchase, itemIds: string[]): Promise<void> {
    this.isPurchaseOpen(purchase);
    await this.repository.setReleased(purchase.id, itemIds, null);
    this.logger.log(`Unreleased ${pluralize('item', itemIds.length, true)} on purchase ${purchase.purchaseNumber}`);
  }

  // Returns one page of a purchase's items with how far each has got, filtered by the bucket the table is on
  findForTable(
    purchase: QuotedPurchase,
    scope: QuotingScope,
    state: TableState,
  ): Promise<{ result: PurchaseItemTableRow[]; count: number }> {
    const quoting = { required: purchase.quotationsRequired, minimum: purchase.minQuotations, ...scope };
    const fieldMap: FieldMap = {
      bucket: {
        expression: (value) => purchaseItemBucketCondition(String(value) as PurchaseItemBucket, quoting),
        type: 'string',
      },
      categoryId: { column: inventoryItems.categoryId, type: 'string' },
      purchasingGroupId: { column: purchaseItems.purchasingGroupId, type: 'string' },
      supplierId: { expression: (value) => purchaseItemProgress.isAllocatedTo(String(value)), type: 'string' },
      inventoryItemName: { column: inventoryItems.name, type: 'string' },
      primaryQty: { column: purchaseItems.primaryQty, type: 'number' },
      neededBy: { column: purchaseItems.neededBy, type: 'string' },
    };
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 50, offset = 0 } = state.pagination;
    return this.repository.findForTable(purchase.id, scope, {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, PurchaseItemsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(inventoryItems.name)],
      limit,
      offset,
    });
  }

  // Returns one page of the document lines that move a purchase item, narrowed by kind, status or supplier and ordered by
  // the table's state, oldest first unless it sorts them
  findDocumentsForTable(
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemDocumentRow[]; count: number }> {
    const fieldMap: FieldMap = {
      type: { column: purchaseItemDocuments.type, type: 'string' },
      status: { column: purchaseItemDocuments.status, type: 'string' },
      supplierId: { column: purchaseItemDocuments.supplierId, type: 'string' },
      date: { column: purchaseItemDocuments.date, type: 'string' },
      documentNumber: { column: purchaseItemDocuments.documentNumber, type: 'string' },
    };
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 50, offset = 0 } = state.pagination;
    return this.repository.findDocumentsForTable(itemId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, { documentNumber: fieldMap.documentNumber }),
      ),
      orderBy:
        orderBy.length > 0 ? orderBy : [asc(purchaseItemDocuments.date), asc(purchaseItemDocuments.documentNumber)],
      limit,
      offset,
    });
  }

  // Returns one page of the item list — the allocations of items on Open purchases, an item without one as its own row —
  // narrowed by bucket, site, supplier and category and searched by item name, code or purchase number; soonest needed
  // first unless the table sorts it
  findItemListForTable(state: TableState): Promise<{ result: PurchaseItemListRow[]; count: number }> {
    const fieldMap = PurchaseItemsDomainService.ITEM_LIST_FIELD_MAP;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 50, offset = 0 } = state.pagination;
    return this.repository.findForItemList({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, PurchaseItemsDomainService.ITEM_LIST_SEARCH_FIELD_MAP),
      ),
      orderBy:
        orderBy.length > 0
          ? orderBy
          : [
              sql`${purchaseItems.neededBy} asc nulls last`,
              asc(inventoryItems.name),
              asc(purchases.purchaseNumber),
              asc(purchaseItemAllocations.id),
            ],
      limit,
      offset,
    });
  }

  // Counts a purchase's items in each bucket of the items table
  findFacets(purchase: QuotedPurchase, scope: QuotingScope): Promise<PurchaseItemFacets> {
    const quoting = { required: purchase.quotationsRequired, minimum: purchase.minQuotations, ...scope };
    const conditions = Object.fromEntries(
      Object.values(PurchaseItemBucketValues).map((bucket) => [bucket, purchaseItemBucketCondition(bucket, quoting)]),
    ) as Record<PurchaseItemBucket, SQL>;
    return this.repository.countMatching(purchase.id, conditions);
  }

  // Returns one purchase item of a purchase
  async findById(purchaseId: string, itemId: string): Promise<PurchaseItemDto> {
    return PurchaseItemDto.from(await this.repository.findOnPurchaseOrThrow(purchaseId, itemId));
  }

  // Returns the items of a purchase with item names, primary units and allocated quantities
  findByPurchaseId(purchaseId: string): Promise<PurchaseItemRow[]> {
    return this.repository.findByPurchaseId(purchaseId);
  }

  // Lowers the requested quantity of the given items by the given amounts, removing an item left with nothing, in the
  // caller's transaction
  async lowerBy(purchaseId: string, drops: { itemId: string; primaryQty: number }[]): Promise<void> {
    const items = await this.repository.findDetailsOnPurchase(
      purchaseId,
      drops.map((drop) => drop.itemId),
    );
    const dropByItem = new Map(drops.map((drop) => [drop.itemId, drop.primaryQty]));
    const left = items.map((item) => ({
      id: item.id,
      primaryQty: new Decimal(item.primaryQty).minus(dropByItem.get(item.id) ?? 0).toDecimalPlaces(3),
    }));
    await this.repository.deleteByIds(left.filter((item) => item.primaryQty.lte(0)).map((item) => item.id));
    await this.repository.updateQuantities(
      left
        .filter((item) => item.primaryQty.gt(0))
        .map((item) => ({ id: item.id, primaryQty: item.primaryQty.toNumber() })),
    );
  }

  // Lowers every item of a closing purchase to what its allocations' schedule lines still hold on POs, removing an item
  // nothing of which is ordered once none of its allocations is left, in the caller's transaction
  async lowerToOrdered(purchaseId: string): Promise<void> {
    const items = await this.repository.findOrderedQuantities(purchaseId);
    const drops = items.flatMap((item) => {
      const ordered = new Decimal(item.orderedPrimaryQty);
      if (ordered.gte(item.primaryQty)) return [];
      if (ordered.lte(0) && item.hasAllocations) return [];
      return [{ itemId: item.id, primaryQty: new Decimal(item.primaryQty).minus(ordered).toNumber() }];
    });
    await this.lowerBy(purchaseId, drops);
  }

  // Returns the inventory items of a purchase still to allocate
  findUnallocatedItemIds(purchaseId: string): Promise<string[]> {
    return this.repository.findUnallocatedItemIds(purchaseId);
  }

  // Removes an item from a purchase's items while nothing of it is allocated
  async remove(purchase: ItemsPurchase, item: PurchaseItemRow): Promise<void> {
    this.isPurchaseOpen(purchase);
    if (new Decimal(item.allocatedPrimaryQty).gt(0)) {
      throw new ConflictException({
        label: 'Item Allocated',
        detail: `${item.inventoryItemName} is allocated to a supplier; remove its allocations first.`,
      });
    }
    await this.repository.delete(item.id);
    this.logger.log(`Removed item ${item.id} from purchase ${purchase.purchaseNumber}`);
  }

  // Removes many items from a purchase in one statement while nothing of any is allocated; refused whole, naming each
  // allocated item, so the table can flag them
  async removeMany(purchase: ItemsPurchase, items: PurchaseItemRow[]): Promise<void> {
    this.isPurchaseOpen(purchase);
    const allocated = items.filter((item) => new Decimal(item.allocatedPrimaryQty).gt(0));
    if (allocated.length > 0) {
      throw new ConflictException({
        label: 'Items Allocated',
        detail: `${pluralize('selected item', allocated.length, true)} allocated to a supplier; untick them and remove the rest.`,
        errors: allocated.map((item) => ({ field: `itemIds.${item.id}`, message: 'Allocated to a supplier' })),
      });
    }
    await this.repository.deleteManyOnPurchase(
      purchase.id,
      items.map((item) => item.id),
    );
    this.logger.log(`Removed ${items.length} items from purchase ${purchase.purchaseNumber}`);
  }

  // Rejects an item for another site than the one that raised the purchase (400); a purchase no site raised takes items
  // for any of the purchasing organization's sites
  private assertSiteOfPurchase(purchase: ItemsPurchase, siteId: string, field: string): void {
    if (purchase.siteId === null || purchase.siteId === siteId) return;
    throw new BadRequestException({
      label: 'Wrong Site',
      detail: `"${purchase.purchaseNumber}" was raised by a site and holds items for that site only.`,
      errors: [{ field, message: 'Not the site that raised it' }],
    });
  }

  // Rejects an items change unless the purchase is open (409)
  private isPurchaseOpen(purchase: ItemsPurchase): void {
    if (purchase.status === PurchaseStatusValues.OPEN) return;
    throw new ConflictException({
      label: 'Items Locked',
      detail: `"${purchase.purchaseNumber}" is ${purchase.status.toLowerCase()}, so its items can no longer change.`,
    });
  }
}
