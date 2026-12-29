import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO, parseISO } from 'date-fns';
import {
  convertMinorAt,
  type ExchangeRatio,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  InboundDeliverySourceValues,
  inventoryItems,
} from '@/db/schema';
import { GoodsReceiptItemDto } from '../dto/entity/goods-receipt-item.dto';
import { GoodsReceiptItemsCostDto } from '../dto/entity/goods-receipt-items-cost.dto';
import type { GoodsReceiptTreeNode } from '../dto/entity/goods-receipt-tree.dto';
import { PurchaseOrderReceiptItemFlagsDto } from '../dto/entity/purchase-order-receipt-item-flags.dto';
import type { UpdateGoodsReceiptItemDto } from '../dto/request/update-goods-receipt-item.dto';
import {
  type GoodsReceiptItemContext,
  type GoodsReceiptItemRow,
  GoodsReceiptItemsDomainRepository,
} from '../repositories/goods-receipt-items.repository';
import type { GoodsReceiptRow } from '../repositories/goods-receipts.repository';

export interface GoodsReceiptItemCost {
  item: GoodsReceiptItemRow;
  acceptedQty: number;
  // What came into stock, in the stock unit: what counted pieces weighed
  acceptedPrimaryQty: number;
  // What it counts for on its order line: a piece counts as the order says whatever it weighs
  orderPrimaryQty: number;
  unitCost: bigint;
  value: bigint;
  // What its order's currency is worth in the legal entity's as the receipt values it
  exchangeRate: ExchangeRatio;
}

// What an order's currency is worth in the legal entity's on the day a receipt arrives, for an item whose order does
// not fix its rate; nothing when no rate is known
export type ReceiptDayRate = (item: GoodsReceiptItemRow) => ExchangeRatio | undefined;

@Injectable()
export class GoodsReceiptItemsDomainService {
  private readonly logger = new Logger(GoodsReceiptItemsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
  };
  private static readonly FIELD_MAP: FieldMap = {
    ...GoodsReceiptItemsDomainService.SEARCH_FIELD_MAP,
    receivedQty: { column: goodsReceiptItems.receivedQty, type: 'number' },
    rejectedQuantity: { column: goodsReceiptItems.rejectedQuantity, type: 'number' },
  };

  constructor(private readonly itemsRepository: GoodsReceiptItemsDomainRepository) {}

  // Changes the received, rejected or written-off quantity of an item on a draft receipt, in primary units too by its PO
  // line's ratio. Stock from another of our sites is never rejected: what is lost or damaged on its way is written off,
  // which only such a receipt does
  async updateItem(
    receipt: GoodsReceiptRow,
    item: GoodsReceiptItemRow,
    dto: UpdateGoodsReceiptItemDto,
  ): Promise<SuccessResponseDto> {
    const receivedQty = dto.receivedQty ?? item.receivedQty;
    const rejectedQuantity = dto.rejectedQuantity ?? item.rejectedQuantity;
    const writtenOffQuantity = dto.writtenOffQuantity ?? item.writtenOffQuantity;
    this.assertRejectedWithinReceived(receivedQty, rejectedQuantity);
    this.assertWriteOffFitsReceipt(receipt, receivedQty, rejectedQuantity, writtenOffQuantity);
    const primaryPerOrderUnit = new Decimal(item.poPrimaryUomQty).dividedBy(item.orderedQty);
    const primaryOf = (quantity: number) =>
      primaryPerOrderUnit.times(quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();

    await this.itemsRepository.update(item.id, {
      receivedQty,
      rejectedQuantity,
      writtenOffQuantity,
      receivedPrimaryQty: primaryOf(receivedQty),
      rejectedPrimaryQty: primaryOf(rejectedQuantity),
      writtenOffPrimaryQty: primaryOf(writtenOffQuantity),
      deliveryCompletion: dto.deliveryCompletion,
    });
    this.logger.log(`Updated item ${item.id} on goods receipt ${receipt.grNumber}`);
    return { success: true, message: `"${item.inventoryItemName}" updated on goods receipt "${receipt.grNumber}".` };
  }

  // Returns one item of a receipt with its purchase order context and flags
  async findById(goodsReceiptId: string, itemId: string, leCurrencyCode: string): Promise<GoodsReceiptItemDto> {
    return GoodsReceiptItemDto.from(await this.findOnReceiptOrThrow(goodsReceiptId, itemId), leCurrencyCode);
  }

  // Returns one page of a receipt's items with their purchase order context and flags
  async findForTable(
    goodsReceiptId: string,
    state: TableState,
    leCurrencyCode: string,
  ): Promise<{ result: GoodsReceiptItemDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, GoodsReceiptItemsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.itemsRepository.findForTable(goodsReceiptId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, GoodsReceiptItemsDomainService.FIELD_MAP),
        FilterProcessor.buildSearch(state.search, GoodsReceiptItemsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(goodsReceiptItems.createdAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => GoodsReceiptItemDto.from(row, leCurrencyCode)), count };
  }

  // Loads an item of the given receipt, throwing when it is not on it
  async findOnReceiptOrThrow(goodsReceiptId: string, itemId: string): Promise<GoodsReceiptItemRow> {
    const item = await this.itemsRepository.findOnReceipt(goodsReceiptId, itemId);
    if (!item) throw new NotFoundException('Goods receipt item not found.');
    return item;
  }

  // Loads what the item's lots, lines and serials are written against, throwing unless its receipt is a draft
  async findDraftContextOrThrow(goodsReceiptId: string, itemId: string): Promise<GoodsReceiptItemContext> {
    const context = await this.itemsRepository.findContext(goodsReceiptId, itemId);
    if (!context) throw new NotFoundException('Goods receipt item not found.');
    if (context.receiptStatus === GoodsReceiptStatusValues.DRAFT) return context;
    throw new BadRequestException({
      label: 'Goods Receipt Posted',
      detail: 'The goods receipt is posted, so its lots, lines and serials can no longer change.',
    });
  }

  // Returns the flagged items of a purchase order's receipts, newest receipt first, each with its receipt and flags
  async findFlaggedForPurchaseOrder(
    purchaseOrderId: string,
    leCurrencyCode: string,
  ): Promise<PurchaseOrderReceiptItemFlagsDto[]> {
    const items = await this.itemsRepository.findByPurchaseOrderId(purchaseOrderId);
    return items
      .map((row) => PurchaseOrderReceiptItemFlagsDto.from(row, leCurrencyCode))
      .filter((item) => item.flags.length > 0);
  }

  // Returns every item of a receipt with its PO line and distribution progress, in entry order
  findByReceiptId(goodsReceiptId: string): Promise<GoodsReceiptItemRow[]> {
    return this.itemsRepository.findByReceiptId(goodsReceiptId);
  }

  // Returns the inventory items counted on a receipt
  findInventoryItemIds(goodsReceiptId: string): Promise<string[]> {
    return this.itemsRepository.findInventoryItemIds(goodsReceiptId);
  }

  // Returns the receipt's items with their lots and lines as a tree
  findTree(goodsReceiptId: string): Promise<GoodsReceiptTreeNode[]> {
    return this.itemsRepository.findTreeByReceiptId(goodsReceiptId);
  }

  // Values each item from its PO line: the LE-currency line total over its ordered plus expected free primary units.
  // A posted item keeps the rate it was valued at; before that an order in the legal entity's currency or with a fixed
  // rate converts at its own, and any other at the rate on the day the receipt arrives (SAP's fixed exchange rate)
  async findProvisionalCosts(
    goodsReceiptId: string,
    leCurrencyCode: string,
    receiptDayRate: ReceiptDayRate,
  ): Promise<GoodsReceiptItemCost[]> {
    const items = await this.itemsRepository.findByReceiptId(goodsReceiptId);
    return items.map((item) => {
      const exchangeRate = this.rateOf(item, leCurrencyCode, receiptDayRate);
      const lineTotal = new Decimal(
        convertMinorAt(item.poTotalPrice, item.poCurrencyCode, leCurrencyCode, exchangeRate).toString(),
      );
      const expectedPrimaryQty = new Decimal(item.poPrimaryUomQty).plus(item.poFreePrimaryQty);
      const acceptedQty = new Decimal(item.receivedQty).minus(item.rejectedQuantity);
      const receivedPrimaryQty =
        item.weighedPrimaryQty === null
          ? new Decimal(item.receivedPrimaryQty)
          : new Decimal(item.weighedPrimaryQty).plus(item.rejectedPrimaryQty).plus(item.writtenOffPrimaryQty);
      const acceptedPrimaryQty = receivedPrimaryQty.minus(item.rejectedPrimaryQty);
      // Ordered by the piece, a piece costs what the order says whatever it weighs
      const received = item.orderedInPieces ? acceptedQty : acceptedPrimaryQty;
      const expected = item.orderedInPieces
        ? expectedPrimaryQty.times(item.orderedQty).dividedBy(item.poPrimaryUomQty)
        : expectedPrimaryQty;
      const byContent = this.valueByContent(item, leCurrencyCode, exchangeRate);
      const value = byContent ? byContent : lineTotal.times(received).dividedBy(expected);
      const unitCost =
        (item.orderedInPieces || byContent) && acceptedPrimaryQty.gt(0)
          ? value.dividedBy(acceptedPrimaryQty)
          : lineTotal.dividedBy(expectedPrimaryQty);
      return {
        item,
        acceptedQty: acceptedQty.toNumber(),
        acceptedPrimaryQty: acceptedPrimaryQty.toNumber(),
        orderPrimaryQty: new Decimal(item.receivedPrimaryQty).minus(item.rejectedPrimaryQty).toNumber(),
        unitCost: BigInt(unitCost.toFixed(0, Decimal.ROUND_HALF_UP)),
        value: BigInt(value.toFixed(0, Decimal.ROUND_HALF_UP)),
        exchangeRate,
      };
    });
  }

  // The currencies of a draft receipt's items that convert at the rate on the day it arrives
  async findReceiptDayCurrencies(goodsReceiptId: string, leCurrencyCode: string): Promise<string[]> {
    const items = await this.itemsRepository.findByReceiptId(goodsReceiptId);
    return _.uniq(
      items
        .filter((item) => GoodsReceiptItemsDomainService.takesReceiptDayRate(item, leCurrencyCode))
        .map((item) => item.poCurrencyCode),
    );
  }

  // Keeps on each item the rate a posted receipt valued it at, in the caller's transaction
  async keepExchangeRates(costs: GoodsReceiptItemCost[]): Promise<void> {
    for (const cost of costs) await this.itemsRepository.setExchangeRate(cost.item.id, cost.exchangeRate);
  }

  // Returns the provisional cost of every item on the receipt, read-only until a supplier invoice sets the final one
  async findItemsCost(goodsReceiptId: string, leCurrencyCode: string): Promise<GoodsReceiptItemsCostDto> {
    // A draft's items are shown at their order's rate; the rate on the day it arrives is taken when it is posted
    return GoodsReceiptItemsCostDto.from(
      await this.findProvisionalCosts(goodsReceiptId, leCurrencyCode, (item) => item.poExchangeRate),
      leCurrencyCode,
    );
  }

  // Removes an item, with its lots and lines, from a draft receipt
  async removeItem(receipt: GoodsReceiptRow, item: GoodsReceiptItemRow): Promise<SuccessResponseDto> {
    await this.itemsRepository.delete(item.id);
    this.logger.log(`Removed item ${item.id} from goods receipt ${receipt.grNumber}`);
    return { success: true, message: `"${item.inventoryItemName}" removed from goods receipt "${receipt.grNumber}".` };
  }

  // Rejects rejecting more than was received
  private assertWriteOffFitsReceipt(
    receipt: Pick<GoodsReceiptRow, 'deliverySource'>,
    receivedQty: number,
    rejectedQuantity: number,
    writtenOffQuantity: number,
  ): void {
    const shipped = receipt.deliverySource === InboundDeliverySourceValues.SHIPPED;
    if (shipped && rejectedQuantity > 0) {
      throw new BadRequestException({
        label: 'Write Off Instead',
        detail: 'Stock from another of our sites is not rejected; write off what was lost or damaged on its way.',
        errors: [{ field: 'rejectedQuantity', message: 'Write it off instead' }],
      });
    }
    if (!shipped && writtenOffQuantity > 0) {
      throw new BadRequestException({
        label: 'Nothing in Transit',
        detail: 'Only stock shipped by another of our sites is written off on receipt; reject what you refuse.',
        errors: [{ field: 'writtenOffQuantity', message: 'Only on stock from our sites' }],
      });
    }
    if (new Decimal(rejectedQuantity).plus(writtenOffQuantity).lte(receivedQty)) return;
    throw new BadRequestException({
      label: 'Too Much Written Off',
      detail: `Only ${receivedQty} were received, so no more than that can be written off.`,
      errors: [{ field: 'writtenOffQuantity', message: 'More than received' }],
    });
  }

  private assertRejectedWithinReceived(receivedQty: number, rejectedQuantity: number): void {
    if (rejectedQuantity <= receivedQty) return;
    throw new BadRequestException({
      label: 'Too Many Rejected',
      detail: `Only ${receivedQty} were received, so no more than that can be rejected.`,
      errors: [{ field: 'rejectedQuantity', message: 'More than received' }],
    });
  }

  // Values an item whose order prices its content by what the lots put away hold, spread over the free goods as the order's
  // total is; null when the order prices the goods or no lot is put away yet
  private valueByContent(
    item: GoodsReceiptItemRow,
    leCurrencyCode: string,
    exchangeRate: ExchangeRatio,
  ): Decimal | null {
    if (item.poContentUnitPrice === null || item.contentQty === null || item.contentQty === 0) return null;
    const amount = new Decimal(item.poContentUnitPrice.toString()).times(item.contentQty);
    const converted = convertMinorAt(
      BigInt(amount.toFixed(0, Decimal.ROUND_HALF_UP)),
      item.poCurrencyCode,
      leCurrencyCode,
      exchangeRate,
    );
    const expectedPrimaryQty = new Decimal(item.poPrimaryUomQty).plus(item.poFreePrimaryQty);
    return new Decimal(converted.toString()).times(item.poPrimaryUomQty).dividedBy(expectedPrimaryQty);
  }

  private static takesReceiptDayRate(item: GoodsReceiptItemRow, leCurrencyCode: string): boolean {
    return item.exchangeRate === null && item.poCurrencyCode !== leCurrencyCode && !item.poExchangeRateFixed;
  }

  private rateOf(item: GoodsReceiptItemRow, leCurrencyCode: string, receiptDayRate: ReceiptDayRate): ExchangeRatio {
    if (item.exchangeRate !== null) return item.exchangeRate;
    if (!GoodsReceiptItemsDomainService.takesReceiptDayRate(item, leCurrencyCode)) return item.poExchangeRate;
    const rate = receiptDayRate(item);
    if (rate) return rate;
    const day = formatISO(parseISO(item.receivedDate), { representation: 'date' });
    throw new BadRequestException({
      label: 'No Exchange Rate',
      detail: `There is no exchange rate from ${item.poCurrencyCode} to ${leCurrencyCode} on ${day}. Add one under Exchange Rates, or fix the exchange rate on the purchase order.`,
    });
  }
}
