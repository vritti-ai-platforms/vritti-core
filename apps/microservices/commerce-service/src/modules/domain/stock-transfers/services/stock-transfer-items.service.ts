import { isSerialTracked } from '@domain/order-allocations/order-stock-plan';
import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, eq, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { inventoryItems, type StockTransferItem, stockTransferItems } from '@/db/schema';
import { remainingOf, StockTransferItemRowDto } from '../dto/entity/stock-transfer-item-row.dto';
import {
  type AllocatedTransferLine,
  type StockTransferItemRow,
  StockTransferItemsDomainRepository,
  type TransferItemUnitFacts,
} from '../repositories/stock-transfer-items.repository';

export type StockTransferItemInput = {
  inventoryItemId: string;
  uomId: string;
  unitQty: number;
  stockQty: number;
  neededBy?: string | null;
};

export type AllocatedTransferItemInput = StockTransferItemInput & { purchaseItemAllocationId: string };

@Injectable()
export class StockTransferItemsDomainService {
  private readonly logger = new Logger(StockTransferItemsDomainService.name);

  private static readonly SORT_FIELD_MAP: FieldMap = {
    itemName: { column: inventoryItems.name, type: 'string' },
    itemSku: { column: inventoryItems.sku, type: 'string' },
    neededBy: { column: stockTransferItems.neededBy, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    itemName: { column: inventoryItems.name, type: 'string' },
    itemSku: { column: inventoryItems.sku, type: 'string' },
  };

  constructor(private readonly repository: StockTransferItemsDomainRepository) {}

  // Adds an item to a draft transfer, once per item
  async add(transferId: string, input: StockTransferItemInput): Promise<StockTransferItem> {
    const existing = await this.repository.findOne({
      stockTransferId: transferId,
      inventoryItemId: input.inventoryItemId,
      purchaseItemAllocationId: { isNull: true },
    });
    if (existing) {
      throw new ConflictException({
        label: 'Item Already on Transfer',
        detail: 'This item is already on the transfer; change its quantity instead.',
        errors: [{ field: 'inventoryItemId', message: 'Already on this transfer' }],
      });
    }
    const item = await this.repository.create({ stockTransferId: transferId, ...input });
    this.logger.log(`Added item ${input.inventoryItemId} to stock transfer ${transferId}`);
    return item;
  }

  // Adds a line to a draft transfer for each purchase allocation it carries; an item may come on several such lines
  async addForAllocations(transferId: string, inputs: AllocatedTransferItemInput[]): Promise<StockTransferItem[]> {
    const items = await this.repository.createMany(inputs.map((input) => ({ stockTransferId: transferId, ...input })));
    this.logger.log(`Added ${items.length} allocated items to stock transfer ${transferId}`);
    return items;
  }

  // Changes a draft transfer item's unit, quantity or needed-by date
  async update(item: StockTransferItemRow, changes: Partial<StockTransferItemInput>): Promise<void> {
    await this.repository.update(item.id, changes);
  }

  // Cancels what is left to issue of a requested item, with a reason; what is already issued still arrives
  async cancelRemainder(item: StockTransferItemRow, reason: string): Promise<void> {
    const remaining = remainingOf(item);
    if (remaining.lessThanOrEqualTo(0)) {
      throw new ConflictException({
        label: 'Nothing Left to Cancel',
        detail: `"${item.itemName}" is issued or cancelled in full.`,
      });
    }
    await this.repository.update(item.id, {
      cancelledStockQty: new Decimal(item.cancelledStockQty).plus(remaining).toNumber(),
      cancelReason: reason,
    });
    this.logger.log(`Cancelled ${remaining.toString()} of stock transfer item ${item.id}`);
  }

  // Loads one item of the transfer, or refuses one that isn't on it
  async findItemOrThrow(transferId: string, itemId: string): Promise<StockTransferItemRow> {
    const item = await this.repository.findItem(transferId, itemId);
    if (!item) throw new NotFoundException('Stock transfer item not found.');
    return item;
  }

  // Returns one page of the transfer's items with how far each has got
  async findForTable(
    transferId: string,
    state: TableState,
  ): Promise<{ result: StockTransferItemRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, StockTransferItemsDomainService.SORT_FIELD_MAP);
    const { limit = 50, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: and(
        eq(stockTransferItems.stockTransferId, transferId),
        FilterProcessor.buildSearch(state.search, StockTransferItemsDomainService.SEARCH_FIELD_MAP),
      ) as SQL,
      orderBy: orderBy.length > 0 ? orderBy : [asc(stockTransferItems.createdAt), asc(stockTransferItems.id)],
      limit,
      offset,
    });
    return { result: result.map(StockTransferItemRowDto.from), count };
  }

  // Loads every item of the transfer
  findAllOfTransfer(transferId: string): Promise<StockTransferItemRow[]> {
    return this.repository.findAllOfTransfer(transferId);
  }

  // Loads the transfer lines raised for the given purchase allocations, with their transfer's number and status
  findAllocatedLines(allocationIds: string[]): Promise<AllocatedTransferLine[]> {
    return this.repository.findAllocatedLines(allocationIds);
  }

  // Refuses changing a line a purchase release put on the transfer: it follows its purchase allocation, which unreleasing
  // the purchase item takes off
  assertNotAllocated(item: Pick<StockTransferItem, 'purchaseItemAllocationId'>): void {
    if (item.purchaseItemAllocationId === null) return;
    throw new ConflictException({
      label: 'From a Purchase',
      detail:
        'This line came from a purchase release; the purchasing organization changes it by unreleasing the purchase item.',
    });
  }

  // Returns what checking a unit of an item needs, refusing an item tracked by serial number: a transfer moves stock by
  // quantity, lot by lot, and has no serials to pick
  async findUnitFactsOrThrow(inventoryItemId: string, uomId: string): Promise<TransferItemUnitFacts> {
    const facts = await this.repository.findUnitFacts(inventoryItemId, uomId);
    if (!facts) throw new NotFoundException('Inventory item or unit not found.');
    if (isSerialTracked(facts.tracking)) {
      throw new BadRequestException({
        label: 'Serial-Tracked Item',
        detail: "Items tracked by serial number can't be transferred yet.",
        errors: [{ field: 'inventoryItemId', message: 'Tracked by serial number' }],
      });
    }
    return facts;
  }

  // Expresses a quantity of the unit in the item's stock unit by the unit's exact size, refusing a part of a unit the
  // unit doesn't take or a stock quantity that isn't exact at the 3 places quantities keep, or whole for a whole-only
  // stock unit
  stockQtyOf(unitQty: number, unitSize: Decimal, facts: TransferItemUnitFacts): number {
    if (!facts.unitAllowDecimal && !Number.isInteger(unitQty)) {
      throw new BadRequestException({
        label: 'Whole Units Only',
        detail: 'This unit is counted in whole units.',
        errors: [{ field: 'unitQty', message: 'Must be a whole number' }],
      });
    }
    const exact = new Decimal(unitQty).times(unitSize);
    const stockQty = facts.stockUomAllowDecimal ? exact.toDecimalPlaces(3) : exact.floor();
    if (!stockQty.eq(exact)) {
      throw new BadRequestException({
        label: 'Inexact Quantity',
        detail: "This quantity doesn't come to an exact quantity of the item's stock unit.",
        errors: [{ field: 'unitQty', message: 'Not an exact stock quantity' }],
      });
    }
    return stockQty.toNumber();
  }

  // Deletes an item of a draft transfer
  async delete(item: StockTransferItemRow): Promise<void> {
    await this.repository.delete(item.id);
    this.logger.log(`Deleted stock transfer item ${item.id}`);
  }

  // Deletes the given lines of draft transfers
  async deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.repository.deleteMany(inArray(stockTransferItems.id, ids));
    this.logger.log(`Deleted ${ids.length} stock transfer items`);
  }
}
