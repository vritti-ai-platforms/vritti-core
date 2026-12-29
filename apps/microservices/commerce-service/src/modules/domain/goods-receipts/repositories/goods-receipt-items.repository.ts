import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import {
  aliasedTable,
  and,
  asc,
  desc,
  eq,
  exists,
  getColumns,
  isNotNull,
  ne,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import {
  contentUomSymbolOf,
  type DisplayUnitRatios,
  displayUnitRatios,
  type ExchangeRatio,
  type GoodsReceiptItem,
  type GoodsReceiptStatus,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceiptLineItems,
  goodsReceiptLines,
  goodsReceiptLots,
  goodsReceipts,
  type InboundDeliverySource,
  type InventoryTracking,
  InventoryTrackingValues,
  inboundDeliveries,
  inventoryItemMrps,
  inventoryItems,
  inventoryItemUomConversions,
  locations,
  type NewGoodsReceiptItem,
  orderLinePurchases,
  type PurchaseRef,
  purchaseOrderItems,
  purchaseOrders,
  UomSizeKindValues,
  uom,
} from '@/db/schema';
import type { GoodsReceiptTreeNode } from '../dto/entity/goods-receipt-tree.dto';

const itemUom = aliasedTable(uom, 'item_uom');
const otherReceiptItems = aliasedTable(goodsReceiptItems, 'other_receipt_items');
const otherReceipts = aliasedTable(goodsReceipts, 'other_receipts');
const receiptItems = aliasedTable(goodsReceiptItems, 'receipt_items');

export type GoodsReceiptItemRow = GoodsReceiptItem & {
  inventoryItemName: string | null;
  inventoryItemTracking: InventoryTracking;
  uomSymbol: string;
  uomDecimals: number;
  primaryUomSymbol: string;
  primaryUomDecimals: number;
  receivedDate: string;
  orderedQty: number;
  poPrimaryUomQty: number;
  poFreePrimaryQty: number;
  poCancelledPrimaryQty: number;
  underDeliveryTolerancePct: number;
  overDeliveryTolerancePct: number;
  unlimitedOverDelivery: boolean;
  poUnitPrice: bigint;
  poContentUnitPrice: bigint | null;
  contentUomSymbol: string | null;
  // What the lots put away hold of the content the order prices, none while it prices the goods or no lot is measured
  contentQty: number | null;
  poTotalPrice: bigint;
  poCurrencyCode: string;
  poExchangeRate: ExchangeRatio;
  poExchangeRateFixed: boolean;
  orderedMrp: bigint | null;
  orderedMrpCurrencyCode: string | null;
  lotMrps: string[];
  alreadyAcceptedPrimaryQty: number;
  distributedQty: number;
  // What its lines weigh in the stock unit, for an item counted in pieces of its own weight; null for any other
  weighedPrimaryQty: number | null;
  // Whether it is ordered, and so priced, by the piece
  orderedInPieces: boolean;
  lotsCount: number;
  linesCount: number;
  unbalancedLinesCount: number;
  earliestExpiryDate: string | null;
  earliestExpiryLotNumber: string | null;
  displayUnitRatios: DisplayUnitRatios;
};

export type PurchaseOrderReceiptItemRow = GoodsReceiptItemRow & {
  grNumber: string;
  receiptStatus: GoodsReceiptStatus;
};

export type GoodsReceiptDraftLine = Pick<
  GoodsReceiptItem,
  'purchaseOrderItemId' | 'inboundDeliveryLineId' | 'inventoryItemId' | 'uomId' | 'receivedQty' | 'receivedPrimaryQty'
>;

export type GoodsReceiptItemContext = Pick<
  GoodsReceiptItem,
  | 'id'
  | 'goodsReceiptId'
  | 'siteId'
  | 'inventoryItemId'
  | 'uomId'
  | 'receivedQty'
  | 'rejectedQuantity'
  | 'writtenOffQuantity'
> & {
  receiptStatus: GoodsReceiptStatus;
  tracking: InventoryTracking;
  deliverySource: InboundDeliverySource;
  purchases: PurchaseRef[];
};

const contentLots = aliasedTable(goodsReceiptLots, 'content_lots');
const contentUom = aliasedTable(uom, 'content_uom');

@Injectable()
export class GoodsReceiptItemsDomainRepository extends PrimaryBaseRepository<typeof goodsReceiptItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, goodsReceiptItems);
  }

  // Returns one page of a receipt's items with their purchase order line and distribution progress
  async findForTable(
    goodsReceiptId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: GoodsReceiptItemRow[]; count: number }> {
    return this.findAllAndCount<GoodsReceiptItemRow>({
      select: this.selection(),
      joins: this.joins(),
      ...options,
      where: and(eq(goodsReceiptItems.goodsReceiptId, goodsReceiptId), options.where),
    });
  }

  // Returns every item of a receipt with its purchase order line and distribution progress
  async findByReceiptId(goodsReceiptId: string): Promise<GoodsReceiptItemRow[]> {
    return this.findAllWithSelect<GoodsReceiptItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: eq(goodsReceiptItems.goodsReceiptId, goodsReceiptId),
      orderBy: [asc(goodsReceiptItems.createdAt)],
    });
  }

  // Returns every receipt item counted against a purchase order's lines, newest receipt first and each receipt's items in line order
  async findByPurchaseOrderId(purchaseOrderId: string): Promise<PurchaseOrderReceiptItemRow[]> {
    return this.findAllWithSelect<PurchaseOrderReceiptItemRow>({
      select: { ...this.selection(), grNumber: goodsReceipts.grNumber, receiptStatus: goodsReceipts.status },
      joins: this.joins(),
      where: eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
      orderBy: [desc(goodsReceipts.receivedDate), desc(goodsReceipts.createdAt), asc(goodsReceiptItems.createdAt)],
    });
  }

  // Loads an item of the given receipt
  findOnReceipt(goodsReceiptId: string, itemId: string): Promise<GoodsReceiptItemRow | undefined> {
    return this.findById<GoodsReceiptItemRow>(itemId, {
      select: this.selection(),
      joins: this.joins(),
      where: eq(goodsReceiptItems.goodsReceiptId, goodsReceiptId),
    });
  }

  // Loads what an item of the given receipt has its lots, lines and serials written against, with its receipt's status,
  // delivery source and the purchases its receipt's PO lines are scheduled for
  async findContext(goodsReceiptId: string, itemId: string): Promise<GoodsReceiptItemContext | undefined> {
    const [context] = await this.db
      .select({
        id: goodsReceiptItems.id,
        goodsReceiptId: goodsReceiptItems.goodsReceiptId,
        siteId: goodsReceiptItems.siteId,
        inventoryItemId: goodsReceiptItems.inventoryItemId,
        uomId: goodsReceiptItems.uomId,
        receivedQty: goodsReceiptItems.receivedQty,
        rejectedQuantity: goodsReceiptItems.rejectedQuantity,
        writtenOffQuantity: goodsReceiptItems.writtenOffQuantity,
        receiptStatus: goodsReceipts.status,
        tracking: inventoryItems.tracking,
        deliverySource: inboundDeliveries.source,
        purchases: orderLinePurchases.refs(
          this.db
            .select({ id: receiptItems.purchaseOrderItemId })
            .from(receiptItems)
            .where(eq(receiptItems.goodsReceiptId, goodsReceipts.id)),
        ),
      })
      .from(goodsReceiptItems)
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, goodsReceipts.inboundDeliveryId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, goodsReceiptItems.inventoryItemId))
      .where(and(eq(goodsReceiptItems.id, itemId), eq(goodsReceiptItems.goodsReceiptId, goodsReceiptId)))
      .limit(1);
    return context;
  }

  // Returns the inventory items counted on a receipt
  async findInventoryItemIds(goodsReceiptId: string): Promise<string[]> {
    const rows = await this.findMany({ where: { goodsReceiptId } });
    return rows.map((row) => row.inventoryItemId);
  }

  // Returns the receipt's item tree in one query: items, then lots and lines below them by how each item is tracked
  async findTreeByReceiptId(goodsReceiptId: string): Promise<GoodsReceiptTreeNode[]> {
    const itemLines = eq(goodsReceiptLines.goodsReceiptItemId, goodsReceiptItems.id);
    const itemLots = eq(goodsReceiptLots.goodsReceiptItemId, goodsReceiptItems.id);
    const distributedQuantity = this.sumLineQuantity(itemLines);
    const acceptedQuantity = sql`${goodsReceiptItems.receivedQty} - ${goodsReceiptItems.rejectedQuantity} - ${goodsReceiptItems.writtenOffQuantity}`;

    const node = sql<GoodsReceiptTreeNode>`json_build_object(
      'id', ${goodsReceiptItems.id},
      'name', coalesce(${inventoryItems.name}, ${goodsReceiptItems.inventoryItemId}::text),
      'kind', 'item',
      'balanced', ${this.linesBalanced(itemLines)} and ${distributedQuantity} = ${acceptedQuantity},
      'badge', concat_ws(' ', concat(trim_scale(${distributedQuantity})::text, '/', trim_scale(${acceptedQuantity})::text), ${itemUom.symbol}),
      'children', case ${inventoryItems.tracking}
        when ${InventoryTrackingValues.LOT} then ${this.lotNodes(itemLots, false)}
        when ${InventoryTrackingValues.LOT_SERIAL} then ${this.lotNodes(itemLots, true)}
        when ${InventoryTrackingValues.SERIAL} then ${this.lineNodes(itemLines)}
        else '[]'::json
      end
    )`;

    const rows = await this.db
      .select({ node })
      .from(goodsReceiptItems)
      .innerJoin(inventoryItems, eq(inventoryItems.id, goodsReceiptItems.inventoryItemId))
      .innerJoin(itemUom, eq(itemUom.id, goodsReceiptItems.uomId))
      .where(eq(goodsReceiptItems.goodsReceiptId, goodsReceiptId))
      .orderBy(asc(goodsReceiptItems.createdAt));
    return rows.map((row) => row.node);
  }

  // Keeps the rate a posted receipt valued an item at
  async setExchangeRate(id: string, exchangeRate: ExchangeRatio): Promise<void> {
    await this.db.update(goodsReceiptItems).set({ exchangeRate }).where(eq(goodsReceiptItems.id, id));
  }

  // Inserts the given items in one statement
  async insertMany(rows: NewGoodsReceiptItem[]): Promise<void> {
    await this.db.insert(goodsReceiptItems).values(rows);
  }

  // Selects an item with its units, PO line and its MRP, earlier posted receipts, distribution progress, earliest expiry,
  // its lots' MRPs and what
  // turns the item into its display unit
  private selection() {
    const ownLines = eq(goodsReceiptLines.goodsReceiptItemId, goodsReceiptItems.id);
    const ownLots = eq(goodsReceiptLots.goodsReceiptItemId, goodsReceiptItems.id);
    const acceptedOnOtherPostedReceipts = this.db
      .select({
        total: sql`coalesce(sum(${otherReceiptItems.receivedPrimaryQty} - ${otherReceiptItems.rejectedPrimaryQty}), 0)`,
      })
      .from(otherReceiptItems)
      .innerJoin(otherReceipts, eq(otherReceipts.id, otherReceiptItems.goodsReceiptId))
      .where(
        and(
          eq(otherReceiptItems.purchaseOrderItemId, goodsReceiptItems.purchaseOrderItemId),
          ne(otherReceiptItems.goodsReceiptId, goodsReceiptItems.goodsReceiptId),
          eq(otherReceipts.status, GoodsReceiptStatusValues.POSTED),
        ),
      );
    const earliestExpiryDate = this.db
      .select({ expiryDate: goodsReceiptLots.expiryDate })
      .from(goodsReceiptLots)
      .where(ownLots)
      .orderBy(asc(goodsReceiptLots.expiryDate))
      .limit(1);
    const lotMrps = this.db
      .select({ values: sql`array_agg(${goodsReceiptLots.mrp}::text)` })
      .from(goodsReceiptLots)
      .where(and(ownLots, isNotNull(goodsReceiptLots.mrp)));
    const earliestExpiryLotNumber = this.db
      .select({ lotNumber: goodsReceiptLots.lotNumber })
      .from(goodsReceiptLots)
      .where(ownLots)
      .orderBy(asc(goodsReceiptLots.expiryDate))
      .limit(1);

    const weighedPrimaryQty = this.db
      .select({
        total: sql`sum(${goodsReceiptLines.primaryUomQty}) filter (where ${goodsReceiptLines.packQty} is not null)`,
      })
      .from(goodsReceiptLines)
      .where(ownLines);
    const putAwayOfLot = this.db
      .select({ total: sql`coalesce(sum(${goodsReceiptLines.primaryUomQty}), 0)` })
      .from(goodsReceiptLines)
      .where(eq(goodsReceiptLines.goodsReceiptLotId, contentLots.id));
    const contentQty = this.db
      .select({
        total: sql`sum(round((${putAwayOfLot}) * ${contentLots.uomQty} / ${contentLots.primaryUomQty}, ${contentUom.decimals}))`,
      })
      .from(contentLots)
      .innerJoin(contentUom, eq(contentUom.id, contentLots.uomId))
      .where(
        and(
          eq(contentLots.goodsReceiptItemId, goodsReceiptItems.id),
          eq(contentLots.uomId, purchaseOrderItems.contentUomId),
        ),
      );
    const pieceUnit = this.db
      .select({ one: sql`1` })
      .from(inventoryItemUomConversions)
      .where(
        and(
          eq(inventoryItemUomConversions.inventoryItemId, goodsReceiptItems.inventoryItemId),
          eq(inventoryItemUomConversions.uomId, goodsReceiptItems.uomId),
          eq(inventoryItemUomConversions.sizeKind, UomSizeKindValues.PIECES_BY_BATCH),
        ),
      );

    return {
      ...getColumns(goodsReceiptItems),
      inventoryItemName: inventoryItems.name,
      inventoryItemTracking: inventoryItems.tracking,
      uomSymbol: itemUom.symbol,
      uomDecimals: itemUom.decimals,
      primaryUomSymbol: uom.symbol,
      primaryUomDecimals: uom.decimals,
      receivedDate: goodsReceipts.receivedDate,
      orderedQty: purchaseOrderItems.uomQty,
      poPrimaryUomQty: purchaseOrderItems.primaryUomQty,
      poFreePrimaryQty: purchaseOrderItems.freePrimaryQty,
      poCancelledPrimaryQty: purchaseOrderItems.cancelledPrimaryQty,
      underDeliveryTolerancePct: purchaseOrderItems.underDeliveryTolerancePct,
      overDeliveryTolerancePct: purchaseOrderItems.overDeliveryTolerancePct,
      unlimitedOverDelivery: purchaseOrderItems.unlimitedOverDelivery,
      poUnitPrice: purchaseOrderItems.unitPrice,
      poContentUnitPrice: purchaseOrderItems.contentUnitPrice,
      contentUomSymbol: contentUomSymbolOf(purchaseOrderItems.contentUomId),
      contentQty: sql<number | null>`(${contentQty})`.mapWith(Number),
      poTotalPrice: purchaseOrderItems.totalPrice,
      poCurrencyCode: purchaseOrderItems.currencyCode,
      poExchangeRate: purchaseOrders.exchangeRate,
      poExchangeRateFixed: purchaseOrders.exchangeRateFixed,
      orderedMrp: inventoryItemMrps.amount,
      orderedMrpCurrencyCode: inventoryItemMrps.currencyCode,
      lotMrps: sql<string[]>`coalesce((${lotMrps}), '{}')`,
      alreadyAcceptedPrimaryQty: sql<number>`(${acceptedOnOtherPostedReceipts})`.mapWith(Number),
      distributedQty: this.sumLineQuantity(ownLines).mapWith(Number),
      weighedPrimaryQty: sql<number | null>`(${weighedPrimaryQty})`.mapWith(Number),
      orderedInPieces: sql<boolean>`${exists(pieceUnit)}`,
      lotsCount: this.db.$count(goodsReceiptLots, ownLots),
      linesCount: this.db.$count(goodsReceiptLines, ownLines),
      unbalancedLinesCount: this.db.$count(goodsReceiptLines, and(ownLines, eq(goodsReceiptLines.isBalanced, false))),
      earliestExpiryDate: sql<string | null>`(${earliestExpiryDate})`.mapWith(goodsReceiptLots.expiryDate),
      earliestExpiryLotNumber: sql<string | null>`(${earliestExpiryLotNumber})`,
      displayUnitRatios: displayUnitRatios(),
    };
  }

  // Joins the inventory item, the received and primary units, the receipt, and the purchase order line with its order
  private joins(): RepositoryJoin[] {
    return [
      { table: inventoryItems, on: eq(inventoryItems.id, goodsReceiptItems.inventoryItemId), type: 'inner' },
      { table: itemUom, on: eq(itemUom.id, goodsReceiptItems.uomId), type: 'inner' },
      { table: uom, on: eq(uom.id, inventoryItems.uomId), type: 'inner' },
      { table: goodsReceipts, on: eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId), type: 'inner' },
      {
        table: purchaseOrderItems,
        on: eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId),
        type: 'inner',
      },
      { table: purchaseOrders, on: eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId), type: 'inner' },
      { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, purchaseOrderItems.mrpId), type: 'left' },
    ];
  }

  // Sums the quantity of the lines matching the condition
  private sumLineQuantity(lines: SQL) {
    const total = this.db
      .select({ total: sql`coalesce(sum(${goodsReceiptLines.quantity}), 0)` })
      .from(goodsReceiptLines)
      .where(lines);
    return sql<number>`(${total})`;
  }

  // Whether the lines matching the condition exist and every one of them is balanced
  private linesBalanced(lines: SQL) {
    const unbalanced = this.db.$count(goodsReceiptLines, and(lines, eq(goodsReceiptLines.isBalanced, false)));
    return sql`(${this.db.$count(goodsReceiptLines, lines)} > 0 and ${unbalanced} = 0)`;
  }

  // Aggregates the lots matching the condition into tree nodes, with their lines below them when asked
  private lotNodes(lots: SQL, withLines: boolean) {
    const lotLines = eq(goodsReceiptLines.goodsReceiptLotId, goodsReceiptLots.id);
    const children = withLines ? sql`, 'children', ${this.lineNodes(lotLines)}` : sql``;
    const node = sql`json_build_object(
      'id', ${goodsReceiptLots.id},
      'name', ${goodsReceiptLots.lotNumber},
      'kind', 'lot',
      'balanced', ${this.linesBalanced(lotLines)},
      'badge', trim_scale(${this.sumLineQuantity(lotLines)})::text
      ${children}
    )`;
    const nodes = this.db
      .select({ nodes: sql`coalesce(json_agg(${node} order by ${goodsReceiptLots.createdAt}), '[]'::json)` })
      .from(goodsReceiptLots)
      .where(lots);
    return sql`(${nodes})`;
  }

  // Aggregates the lines matching the condition into tree nodes, badged with their serial progress
  private lineNodes(lines: SQL) {
    const serialCount = this.db.$count(
      goodsReceiptLineItems,
      eq(goodsReceiptLineItems.goodsReceiptLineId, goodsReceiptLines.id),
    );
    const node = sql`json_build_object(
      'id', ${goodsReceiptLines.id},
      'name', coalesce(${locations.name}, '—'),
      'kind', 'line',
      'balanced', ${goodsReceiptLines.isBalanced},
      'badge', concat(${serialCount}::text, '/', trim_scale(${goodsReceiptLines.quantity})::text)
    )`;
    const nodes = this.db
      .select({ nodes: sql`coalesce(json_agg(${node} order by ${goodsReceiptLines.createdAt}), '[]'::json)` })
      .from(goodsReceiptLines)
      .leftJoin(locations, eq(locations.id, goodsReceiptLines.locationId))
      .where(lines);
    return sql`(${nodes})`;
  }
}
