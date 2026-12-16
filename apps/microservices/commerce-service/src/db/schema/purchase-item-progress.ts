import {
  and,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias, QueryBuilder, unionAll } from '@vritti/api-sdk/drizzle-pg-core';
import {
  GoodsReceiptStatusValues,
  InboundDeliveryStatusValues,
  PurchaseOrderStatusValues,
  PurchaseStatusValues,
  type PurchaseType,
  StockTransferReceiptLineTypeValues,
  StockTransferStatusValues,
  SupplierBillingLineTypeValues,
} from './enums';
import { goodsReceiptItems } from './goods-receipt-items';
import { goodsReceipts } from './goods-receipts';
import { inboundDeliveries, inboundDeliveryLines } from './inbound-deliveries';
import type { SiteOnOrderSql } from './inventory-item-sites';
import { parties } from './parties';
import { allocationCoveredQty, purchaseItemAllocations } from './purchase-item-allocations';
import { purchaseItemOrderDay, purchaseItems } from './purchase-items';
import { purchaseOrderScheduleLines } from './purchase-order-schedule-lines';
import {
  CLOSED_PURCHASE_ORDER_STATUSES,
  purchaseOrderItemOpenQty,
  purchaseOrderItems,
  purchaseOrders,
} from './purchase-orders';
import { ORDERED_FIRST_PURCHASE_TYPES, TRANSFERRED_PURCHASE_TYPES } from './purchase-types';
import { purchases } from './purchases';
import { stockTransferIssueLines } from './stock-transfer-issue-lines';
import { stockTransferIssues } from './stock-transfer-issues';
import { stockTransferItems } from './stock-transfer-items';
import {
  COMMITTING_TRANSFER_STATUSES,
  INCOMING_TRANSFER_STATUSES,
  itemDueStockQty,
  itemIncomingStockQty,
  itemIssuedStockQty,
  itemSettledStockQty,
  itemToIssueStockQty,
} from './stock-transfer-quantities';
import { stockTransferReceiptLines } from './stock-transfer-receipt-lines';
import { stockTransferReceipts } from './stock-transfer-receipts';
import { stockTransfers } from './stock-transfers';
import { supplierBilling, supplierBillingLines } from './supplier-billing';
import { supplierPoEnrollments } from './supplier-po-enrollments';
import { supplierQuotationItems, supplierQuotations } from './supplier-quotations';
import { suppliers } from './suppliers';

// How far each purchase item has got, in primary units, as correlated subqueries on the outer purchase item: what is
// allocated, ordered on live POs, on its way, received net of returns and invoiced

const liveOrder = notInArray(purchaseOrders.status, [
  PurchaseOrderStatusValues.CANCELLED,
  PurchaseOrderStatusValues.REJECTED,
]);

const DRAFTED_ORDER_STATUSES = [PurchaseOrderStatusValues.DRAFT];

const AWAITING_APPROVAL_ORDER_STATUSES = [
  PurchaseOrderStatusValues.PENDING_APPROVAL,
  PurchaseOrderStatusValues.APPROVED,
];

const SENT_ORDER_STATUSES = [
  PurchaseOrderStatusValues.SENT,
  PurchaseOrderStatusValues.CONFIRMED,
  PurchaseOrderStatusValues.DELIVERY_COMPLETED,
];

const itemScheduleLines = alias(purchaseOrderScheduleLines, 'item_schedule_lines');
const itemAllocations = alias(purchaseItemAllocations, 'item_allocations');

export interface ScheduleLineFillColumns {
  lineId: SQL;
  deliveryDate: SQL;
  id: SQL;
  due: SQL;
}

// Spreads an amount of a PO line over its schedule lines earliest delivery date first (ties by id), each up to what it
// is due; what is left over (free goods, over-delivery) stays on the line. A window, so the rows must hold every
// schedule line of the line; fillScheduleLines in the schedule lines service is its twin
export function scheduleLineFill(lineAmount: SQL, scheduleLine: ScheduleLineFillColumns): SQL {
  const dueBefore = sql`coalesce(sum(${scheduleLine.due}) over (partition by ${scheduleLine.lineId} order by ${scheduleLine.deliveryDate}, ${scheduleLine.id} rows between unbounded preceding and 1 preceding), 0)`;
  return sql`least(${scheduleLine.due}, greatest(${lineAmount} - ${dueBefore}, 0))`;
}

// What the outer PO line's open deliveries carry that posted receipts have not yet accepted
const inTransitOnOrderLine = () => {
  const accepted = new QueryBuilder()
    .select({
      total: sql`coalesce(sum(${goodsReceiptItems.receivedPrimaryQty} - ${goodsReceiptItems.rejectedPrimaryQty}), 0)`,
    })
    .from(goodsReceiptItems)
    .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
    .where(
      and(
        eq(goodsReceiptItems.inboundDeliveryLineId, inboundDeliveryLines.id),
        eq(goodsReceipts.status, GoodsReceiptStatusValues.POSTED),
      ),
    );
  return sql`(${new QueryBuilder()
    .select({ total: sql`coalesce(sum(greatest(${inboundDeliveryLines.primaryUomQty} - (${accepted}), 0)), 0)` })
    .from(inboundDeliveryLines)
    .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
    .where(
      and(
        eq(inboundDeliveryLines.purchaseOrderItemId, purchaseOrderItems.id),
        notInArray(inboundDeliveries.status, [
          InboundDeliveryStatusValues.RECEIVED,
          InboundDeliveryStatusValues.CANCELLED,
        ]),
      ),
    )})`;
};

// The transfer statuses whose lines are on their way to being met, once the supplying site is asked: requested, and
// completed
const SENT_TRANSFER_STATUSES = [StockTransferStatusValues.REQUESTED, StockTransferStatusValues.COMPLETED];

// Every line of the stock transfers the outer purchase item's allocations are on, shaped as a schedule line of its own
// line: due what is requested less cancelled and written off, ordered once the transfer is requested, on its way what is
// issued and not yet received or written off. A transfer is never invoiced to the receiving site, so what it receives is
// settled as an invoiced PO line is
const transferLineAmounts = () => {
  const received = itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.RECEIVED);
  const writtenOff = itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.WRITTEN_OFF);
  return new QueryBuilder()
    .select({
      id: sql<string>`${stockTransferItems.id}`.as('schedule_line_id'),
      lineId: sql<string>`${stockTransferItems.id}`.as('line_id'),
      deliveryDate: sql<string>`${stockTransferItems.neededBy}`.as('delivery_date'),
      allocationId: sql<string | null>`${stockTransferItems.purchaseItemAllocationId}`.as('allocation_id'),
      purchaseItemId: sql<string | null>`${purchaseItemAllocations.purchaseItemId}`.as('purchase_item_id'),
      isTransfer: sql<boolean>`true`.as('is_transfer'),
      isLive: sql<boolean>`${stockTransfers.status} <> ${StockTransferStatusValues.CANCELLED}`.as('is_live'),
      isSent: sql<boolean>`${inArray(stockTransfers.status, SENT_TRANSFER_STATUSES)}`.as('is_sent'),
      isDrafted: sql<boolean>`${eq(stockTransfers.status, StockTransferStatusValues.DRAFT)}`.as('is_drafted'),
      isAwaitingApproval: sql<boolean>`false`.as('is_awaiting_approval'),
      documentNumber: sql<string>`${stockTransfers.transferNumber}`.as('document_number'),
      due: sql<number>`${itemDueStockQty()}`.as('due'),
      lineOrdered: sql<number>`${itemDueStockQty()}`.as('line_ordered'),
      lineReceived: sql<number>`${received}`.as('line_received'),
      lineInTransit: sql<number>`${itemIssuedStockQty(stockTransferItems.id)} - ${received} - ${writtenOff}`.as(
        'line_in_transit',
      ),
      lineInvoiced: sql<number>`${received}`.as('line_invoiced'),
    })
    .from(stockTransferItems)
    .innerJoin(stockTransfers, eq(stockTransfers.id, stockTransferItems.stockTransferId))
    .innerJoin(purchaseItemAllocations, eq(purchaseItemAllocations.id, stockTransferItems.purchaseItemAllocationId))
    .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id));
};

// Every schedule line of the PO lines the outer purchase item's allocations are scheduled on, and every line of the stock
// transfers they are on (transferLineAmounts), with its allocation, its document number and what of its line it
// accounts for: ordered once its PO is sent, drafted or awaiting approval before. A line scheduled once gives its one
// schedule line the line's own numbers (free goods and over-delivery included); a line scheduled several times spreads
// received, on its way and invoiced over them earliest first, keeping free goods and over-delivery on the line
const scheduleLineProgress = () => {
  const orderLineAmounts = new QueryBuilder()
    .select({
      id: sql<string>`${purchaseOrderScheduleLines.id}`.as('schedule_line_id'),
      lineId: sql<string>`${purchaseOrderScheduleLines.purchaseOrderItemId}`.as('line_id'),
      deliveryDate: sql<string>`${purchaseOrderScheduleLines.deliveryDate}`.as('delivery_date'),
      allocationId: sql<string | null>`${purchaseOrderScheduleLines.purchaseItemAllocationId}`.as('allocation_id'),
      purchaseItemId: sql<string | null>`${purchaseItemAllocations.purchaseItemId}`.as('purchase_item_id'),
      isTransfer: sql<boolean>`false`.as('is_transfer'),
      isLive: sql<boolean>`${liveOrder}`.as('is_live'),
      isSent: sql<boolean>`${inArray(purchaseOrders.status, SENT_ORDER_STATUSES)}`.as('is_sent'),
      isDrafted: sql<boolean>`${inArray(purchaseOrders.status, DRAFTED_ORDER_STATUSES)}`.as('is_drafted'),
      isAwaitingApproval: sql<boolean>`${inArray(purchaseOrders.status, AWAITING_APPROVAL_ORDER_STATUSES)}`.as(
        'is_awaiting_approval',
      ),
      documentNumber: sql<string>`${purchaseOrders.poNumber}`.as('document_number'),
      due: sql<number>`${purchaseOrderScheduleLines.primaryUomQty} - ${purchaseOrderScheduleLines.cancelledPrimaryQty}`.as(
        'due',
      ),
      lineOrdered:
        sql<number>`${purchaseOrderItems.primaryUomQty} + ${purchaseOrderItems.freePrimaryQty} - ${purchaseOrderItems.cancelledPrimaryQty}`.as(
          'line_ordered',
        ),
      lineReceived: sql<number>`${purchaseOrderItems.receivedPrimaryQty} - ${purchaseOrderItems.returnedPrimaryQty}`.as(
        'line_received',
      ),
      lineInTransit: sql<number>`${inTransitOnOrderLine()}`.as('line_in_transit'),
      lineInvoiced: sql<number>`${purchaseOrderItems.invoicedPrimaryQty}`.as('line_invoiced'),
    })
    .from(purchaseOrderScheduleLines)
    .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderScheduleLines.purchaseOrderItemId))
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
    .leftJoin(
      purchaseItemAllocations,
      eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
    )
    .where(
      sql`exists (${new QueryBuilder()
        .select({ one: sql`1` })
        .from(itemScheduleLines)
        .innerJoin(itemAllocations, eq(itemAllocations.id, itemScheduleLines.purchaseItemAllocationId))
        .where(
          and(
            eq(itemScheduleLines.purchaseOrderItemId, purchaseOrderScheduleLines.purchaseOrderItemId),
            eq(itemAllocations.purchaseItemId, purchaseItems.id),
          ),
        )})`,
    );
  const amounts = unionAll(orderLineAmounts, transferLineAmounts()).as('schedule_line_amounts');
  const columns = {
    lineId: sql`${amounts.lineId}`,
    deliveryDate: sql`${amounts.deliveryDate}`,
    id: sql`${amounts.id}`,
    due: sql`${amounts.due}`,
  };
  const isOnlyScheduleLine = sql`count(*) over (partition by ${amounts.lineId}) = 1`;
  const share = (lineAmount: SQL) =>
    sql`case when ${isOnlyScheduleLine} then ${lineAmount} else ${scheduleLineFill(lineAmount, columns)} end`;
  return new QueryBuilder()
    .select({
      allocationId: sql<string | null>`${amounts.allocationId}`.as('allocation_id'),
      purchaseItemId: sql<string | null>`${amounts.purchaseItemId}`.as('purchase_item_id'),
      documentNumber: sql<string>`${amounts.documentNumber}`.as('document_number'),
      isTransfer: sql<boolean>`${amounts.isTransfer}`.as('is_transfer'),
      isLive: sql<boolean>`${amounts.isLive}`.as('is_live'),
      ordered:
        sql<number>`case when not ${amounts.isSent} then 0 when ${isOnlyScheduleLine} then ${amounts.lineOrdered} else ${amounts.due} end`.as(
          'ordered',
        ),
      drafted: sql<number>`case when ${amounts.isDrafted} then ${amounts.due} else 0 end`.as('drafted'),
      awaitingApproval: sql<number>`case when ${amounts.isAwaitingApproval} then ${amounts.due} else 0 end`.as(
        'awaiting_approval',
      ),
      received: share(sql`${amounts.lineReceived}`).as('received'),
      inTransit:
        sql<number>`${share(sql`${amounts.lineReceived} + ${amounts.lineInTransit}`)} - ${share(sql`${amounts.lineReceived}`)}`.as(
          'in_transit',
        ),
      invoiced: share(sql`${amounts.lineInvoiced}`).as('invoiced'),
    })
    .from(amounts)
    .as('schedule_line_progress');
};

type ScheduleLineProgress = ReturnType<typeof scheduleLineProgress>;

// Sums an amount over the schedule lines the outer item's allocations are on
const overScheduleLines = (amount: (progress: ScheduleLineProgress) => SQL) => {
  const progress = scheduleLineProgress();
  return sql<number>`(${new QueryBuilder()
    .select({ total: sql`coalesce(sum(${amount(progress)}), 0)` })
    .from(progress)
    .where(sql`${progress.purchaseItemId} = ${purchaseItems.id}`)})`.mapWith(Number);
};

// What an allocation's schedule lines on POs not cancelled or rejected (drafts included) and its lines on transfers not
// cancelled still hold, in primary units: their quantity less what was cancelled of them (and, of a transfer line, what
// was written off on the way)
export function allocationScheduled(allocationId: AnyPgColumn): SQL<number> {
  const onOrders = new QueryBuilder()
    .select({
      total: sql`coalesce(sum(${purchaseOrderScheduleLines.primaryUomQty} - ${purchaseOrderScheduleLines.cancelledPrimaryQty}), 0)`,
    })
    .from(purchaseOrderScheduleLines)
    .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderScheduleLines.purchaseOrderItemId))
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
    .where(and(eq(purchaseOrderScheduleLines.purchaseItemAllocationId, allocationId), liveOrder));
  const onTransfers = new QueryBuilder()
    .select({ total: sql`coalesce(sum(${itemDueStockQty()}), 0)` })
    .from(stockTransferItems)
    .innerJoin(stockTransfers, eq(stockTransfers.id, stockTransferItems.stockTransferId))
    .where(
      and(
        eq(stockTransferItems.purchaseItemAllocationId, allocationId),
        ne(stockTransfers.status, StockTransferStatusValues.CANCELLED),
      ),
    );
  return sql<number>`((${onOrders}) + (${onTransfers}))`.mapWith(Number);
}

export interface PurchaseAllocationProgress {
  scheduled: number;
  drafted: number;
  awaitingApproval: number;
  ordered: number;
  received: number;
  invoiced: number;
  poNumbers: string[];
  transferNumbers: string[];
}

// The numbers of the live POs, or of the live stock transfers, among the given progress rows
const liveNumbers = (progress: ScheduleLineProgress, ofTransfers: boolean) =>
  sql<
    string[]
  >`coalesce(json_agg(distinct ${progress.documentNumber}) filter (where ${progress.isLive} and ${progress.isTransfer} = ${ofTransfers}), '[]'::json)`;

// How far the outer allocation of the outer purchase item has got through its schedule lines and transfer lines, as
// JSON: what POs and transfers not cancelled hold of it, what is on a draft or waiting for approval, ordered on sent POs
// or requested transfers, received and invoiced, and the numbers of its POs and transfers not cancelled
export function allocationProgress(): SQL<PurchaseAllocationProgress> {
  const progress = scheduleLineProgress();
  const total = (amount: SQL) => sql`coalesce(sum(${amount}), 0)`;
  return sql<PurchaseAllocationProgress>`(${new QueryBuilder()
    .select({
      progress: sql`json_build_object('scheduled', ${allocationScheduled(purchaseItemAllocations.id)}, 'drafted', ${total(sql`${progress.drafted}`)}, 'awaitingApproval', ${total(sql`${progress.awaitingApproval}`)}, 'ordered', ${total(sql`${progress.ordered}`)}, 'received', ${total(sql`${progress.received}`)}, 'invoiced', ${total(sql`${progress.invoiced}`)}, 'poNumbers', ${liveNumbers(progress, false)}, 'transferNumbers', ${liveNumbers(progress, true)})`,
    })
    .from(progress)
    .where(sql`${progress.allocationId} = ${purchaseItemAllocations.id}`)})`;
}

// How far the outer allocation of the outer purchase item has got, for a lateral join after both are joined: what POs and
// transfers not cancelled hold of it, what is on a draft or waiting for approval, ordered on sent POs or requested
// transfers, on its way, received and invoiced, and the numbers of its POs and transfers not cancelled; zeros and no
// numbers where the outer allocation is null. Read once per row, so the item list's bucket filter and its columns share
// it
export const allocationRowProgress = (() => {
  const progress = scheduleLineProgress();
  const total = (amount: SQL) => sql<number>`coalesce(sum(${amount}), 0)`;
  return new QueryBuilder()
    .select({
      scheduled: sql<number>`${allocationScheduled(purchaseItemAllocations.id)}`.as('scheduled'),
      drafted: total(sql`${progress.drafted}`).as('drafted'),
      awaitingApproval: total(sql`${progress.awaitingApproval}`).as('awaiting_approval'),
      ordered: total(sql`${progress.ordered}`).as('ordered'),
      inTransit: total(sql`${progress.inTransit}`).as('in_transit'),
      received: total(sql`${progress.received}`).as('received'),
      invoiced: total(sql`${progress.invoiced}`).as('invoiced'),
      poNumbers: liveNumbers(progress, false).as('po_numbers'),
      transferNumbers: liveNumbers(progress, true).as('transfer_numbers'),
    })
    .from(progress)
    .where(sql`${progress.allocationId} = ${purchaseItemAllocations.id}`)
    .as('allocation_row_progress');
})();

export interface PurchaseItemSupplierProgress {
  supplierId: string;
  supplierName: string;
  allocated: number;
  ordered: number;
  inTransit: number;
  received: number;
  invoiced: number;
}

// The outer item's allocations, one per supplier, each with the quantities its schedule lines reached
const bySupplier = () => {
  const total = (amount: SQL) => sql<number>`coalesce(sum(${amount}), 0)`;
  const progress = scheduleLineProgress();
  const allocationProgressRows = new QueryBuilder()
    .select({
      allocationId: sql<string>`${progress.allocationId}`.as('progress_allocation_id'),
      ordered: sql<number>`sum(${progress.ordered})`.as('allocation_ordered'),
      inTransit: sql<number>`sum(${progress.inTransit})`.as('allocation_in_transit'),
      received: sql<number>`sum(${progress.received})`.as('allocation_received'),
      invoiced: sql<number>`sum(${progress.invoiced})`.as('allocation_invoiced'),
    })
    .from(progress)
    .where(sql`${progress.purchaseItemId} = ${purchaseItems.id}`)
    .groupBy(sql`${progress.allocationId}`)
    .as('allocation_progress');
  const lines = new QueryBuilder()
    .select({
      supplierId: sql<string>`${purchaseItemAllocations.supplierId}`.as('supplier_id'),
      supplierName: sql<string>`${parties.displayName}`.as('supplier_name'),
      allocated: total(sql`${purchaseItemAllocations.primaryUomQty}`).as('allocated'),
      ordered: total(sql`${allocationProgressRows.ordered}`).as('ordered'),
      inTransit: total(sql`${allocationProgressRows.inTransit}`).as('in_transit'),
      received: total(sql`${allocationProgressRows.received}`).as('received'),
      invoiced: total(sql`${allocationProgressRows.invoiced}`).as('invoiced'),
    })
    .from(purchaseItemAllocations)
    .innerJoin(suppliers, eq(suppliers.id, purchaseItemAllocations.supplierId))
    .innerJoin(parties, eq(parties.id, suppliers.partyId))
    .leftJoin(allocationProgressRows, sql`${allocationProgressRows.allocationId} = ${purchaseItemAllocations.id}`)
    .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id))
    .groupBy(purchaseItemAllocations.supplierId, parties.displayName)
    .as('item_suppliers');
  return sql<PurchaseItemSupplierProgress[]>`coalesce((${new QueryBuilder()
    .select({
      list: sql`json_agg(json_build_object('supplierId', ${lines.supplierId}, 'supplierName', ${lines.supplierName}, 'allocated', ${lines.allocated}, 'ordered', ${lines.ordered}, 'inTransit', ${lines.inTransit}, 'received', ${lines.received}, 'invoiced', ${lines.invoiced}) order by ${lines.supplierName})`,
    })
    .from(lines)}), '[]'::json)`;
};

// The outer item's allocations still to put on a PO: what each holds beyond what its schedule lines on live POs hold,
// narrowed further by the given condition on the allocation
const allocationsToOrder = (condition?: SQL) =>
  new QueryBuilder()
    .select({
      total: sql`coalesce(sum(greatest(${purchaseItemAllocations.primaryUomQty} - ${allocationScheduled(purchaseItemAllocations.id)}, 0)), 0)`,
    })
    .from(purchaseItemAllocations)
    .where(and(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id), condition));

// The purchase type the outer allocation's supplier sells on: its terms in the purchase's purchasing organization; null
// where it has none
export const allocationPurchaseType = sql<PurchaseType | null>`(${new QueryBuilder()
  .select({ purchaseType: supplierPoEnrollments.purchaseType })
  .from(supplierPoEnrollments)
  .innerJoin(purchases, eq(purchases.id, purchaseItems.purchaseId))
  .where(
    and(
      eq(supplierPoEnrollments.supplierId, purchaseItemAllocations.supplierId),
      eq(supplierPoEnrollments.purchasingOrganizationId, purchases.purchasingOrganizationId),
    ),
  )})`;

// Whether the outer released item has an allocation to a supplier that orders on purchase orders or supplies by stock
// transfer (not a direct type) with quantity still to put on a PO or transfer, on a purchase still receiving
const readyToOrder = () =>
  sql`exists (${new QueryBuilder()
    .select({ one: sql`1` })
    .from(purchaseItemAllocations)
    .innerJoin(purchases, eq(purchases.id, purchaseItems.purchaseId))
    .where(
      and(
        eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id),
        isNotNull(purchaseItems.releasedAt),
        isNull(purchases.receivingClosedAt),
        inArray(allocationPurchaseType, [...ORDERED_FIRST_PURCHASE_TYPES, ...TRANSFERRED_PURCHASE_TYPES]),
        sql`${purchaseItemAllocations.primaryUomQty} > ${allocationScheduled(purchaseItemAllocations.id)}`,
      ),
    )})`;

export const purchaseItemProgress = {
  // What the item's allocations cover: what is paid for and what their schemes bring free
  allocated: () =>
    sql<number>`(${new QueryBuilder()
      .select({ total: sql`coalesce(sum(${allocationCoveredQty}), 0)` })
      .from(purchaseItemAllocations)
      .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id))})`.mapWith(Number),
  ordered: () => overScheduleLines((progress) => sql`${progress.ordered}`),
  onDraft: () => overScheduleLines((progress) => sql`${progress.drafted} + ${progress.awaitingApproval}`),
  // What the item's allocations hold beyond what their schedule lines on POs not cancelled hold
  toOrder: () => sql<number>`(${allocationsToOrder()})`.mapWith(Number),
  inTransit: () => overScheduleLines((progress) => sql`${progress.inTransit}`),
  received: () => overScheduleLines((progress) => sql`${progress.received}`),
  invoiced: () => overScheduleLines((progress) => sql`${progress.invoiced}`),
  // The suppliers whose quotation for the item's purchase quotes it, is posted to the item's site or its purchasing
  // organization and is valid on the item's order day (its default order date, else its needed-by date, else today)
  quotingSuppliers: (today: string) =>
    sql<number>`(${new QueryBuilder()
      .select({ total: sql`count(distinct ${supplierQuotations.supplierId})::int` })
      .from(supplierQuotationItems)
      .innerJoin(supplierQuotations, eq(supplierQuotations.id, supplierQuotationItems.quotationId))
      .where(
        and(
          eq(supplierQuotationItems.purchaseItemId, purchaseItems.id),
          eq(supplierQuotations.purchaseId, purchaseItems.purchaseId),
          lte(supplierQuotations.validFrom, purchaseItemOrderDay(today)),
          or(isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, purchaseItemOrderDay(today))),
          isNotNull(supplierQuotations.postedAt),
        ),
      )})`.mapWith(Number),
  // Each supplier the item is allocated to, by name, with how far its share has got
  bySupplier,
  // Whether the item is allocated to the given supplier
  isAllocatedTo: (supplierId: string) =>
    sql<boolean>`exists (${new QueryBuilder()
      .select({ one: sql`1` })
      .from(purchaseItemAllocations)
      .where(
        and(
          eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id),
          eq(purchaseItemAllocations.supplierId, supplierId),
        ),
      )})`,
};

// The lines of what is already coming to a site, in primary units — the receipts a purchase is netted against, as SAP MRP
// nets open POs and purchase requisitions — each with the item and site it is for:
// - onPo: open PO lines on POs not cancelled, rejected or delivered in full — ordered plus free, less cancelled, less what
//   was received net of returns; goods on an inbound delivery are part of it, never extra
// - requested: the lines of Open purchases still receiving, each with what it still has to have ordered — its quantity
//   less what its allocations' schedule lines and transfer lines hold (drafts included), so nothing is counted twice
// - incomingTransfer: the lines of draft and requested stock transfers to the site, each with what is still coming — in
//   transit included, as transit stock is not on hand
// - committed: the lines of requested stock transfers the site supplies, each with what it still has to issue — stock on
//   hand already promised away, netted off the site's own
const onOrderLine = (line: {
  inventoryItemId: SQL;
  siteId: SQL;
  onPo: SQL;
  requested: SQL;
  incomingTransfer: SQL;
  committed: SQL;
}) => ({
  inventoryItemId: sql<string>`${line.inventoryItemId}`.as('inventory_item_id'),
  siteId: sql<string>`${line.siteId}`.as('site_id'),
  onPo: sql<number>`${line.onPo}`.as('on_po'),
  requested: sql<number>`${line.requested}`.as('requested'),
  incomingTransfer: sql<number>`${line.incomingTransfer}`.as('incoming_transfer'),
  committed: sql<number>`${line.committed}`.as('committed'),
});

const openOnPoLines = () =>
  new QueryBuilder()
    .select(
      onOrderLine({
        inventoryItemId: sql`${purchaseOrderItems.inventoryItemId}`,
        siteId: sql`${purchaseOrders.siteId}`,
        onPo: purchaseOrderItemOpenQty,
        requested: sql`0`,
        incomingTransfer: sql`0`,
        committed: sql`0`,
      }),
    )
    .from(purchaseOrders)
    .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id))
    .where(notInArray(purchaseOrders.status, CLOSED_PURCHASE_ORDER_STATUSES));

// A purchase whose lines still count as requested at its site: Open and still receiving
export const purchaseStillRequesting = and(
  eq(purchases.status, PurchaseStatusValues.OPEN),
  isNull(purchases.receivingClosedAt),
) as SQL;

// What the outer purchase item still has to have put on a PO: its quantity less what its allocations' schedule lines
// hold on POs not cancelled (drafts included) with the free goods their schemes bring on it, in proportion, never below 0
export const stillRequestedQty = sql<number>`greatest(${purchaseItems.primaryQty} - (${new QueryBuilder()
  .select({
    total: sql`coalesce(sum(${allocationScheduled(purchaseItemAllocations.id)} * (${allocationCoveredQty}) / ${purchaseItemAllocations.primaryUomQty}), 0)`,
  })
  .from(purchaseItemAllocations)
  .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id))}), 0)`;

const requestedLines = () =>
  new QueryBuilder()
    .select(
      onOrderLine({
        inventoryItemId: sql`${purchaseItems.inventoryItemId}`,
        siteId: sql`${purchaseItems.siteId}`,
        onPo: sql`0`,
        requested: stillRequestedQty,
        incomingTransfer: sql`0`,
        committed: sql`0`,
      }),
    )
    .from(purchases)
    .innerJoin(purchaseItems, eq(purchaseItems.purchaseId, purchases.id))
    .where(purchaseStillRequesting);

const incomingTransferLines = () =>
  new QueryBuilder()
    .select(
      onOrderLine({
        inventoryItemId: sql`${stockTransferItems.inventoryItemId}`,
        siteId: sql`${stockTransfers.siteId}`,
        onPo: sql`0`,
        requested: sql`0`,
        incomingTransfer: itemIncomingStockQty(),
        committed: sql`0`,
      }),
    )
    .from(stockTransfers)
    .innerJoin(stockTransferItems, eq(stockTransferItems.stockTransferId, stockTransfers.id))
    .where(inArray(stockTransfers.status, INCOMING_TRANSFER_STATUSES));

const committedTransferLines = () =>
  new QueryBuilder()
    .select(
      onOrderLine({
        inventoryItemId: sql`${stockTransferItems.inventoryItemId}`,
        siteId: sql`${stockTransfers.supplyingSiteId}`,
        onPo: sql`0`,
        requested: sql`0`,
        incomingTransfer: sql`0`,
        committed: itemToIssueStockQty(),
      }),
    )
    .from(stockTransfers)
    .innerJoin(stockTransferItems, eq(stockTransferItems.stockTransferId, stockTransfers.id))
    .where(inArray(stockTransfers.status, COMMITTING_TRANSFER_STATUSES));

// What is already coming to a site for one item and what it has promised away, read per row of the outer query on the
// item and site columns given — for the values a page shows, each row reading only its item's lines (every one it ever
// had); a filter over a whole site reads siteOnOrderByItem instead
export function itemOnOrderAtSite(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn): SiteOnOrderSql {
  const onPo = openOnPoLines().as('item_on_po_lines');
  const requested = requestedLines().as('item_requested_lines');
  const incoming = incomingTransferLines().as('item_incoming_transfer_lines');
  const committed = committedTransferLines().as('item_committed_transfer_lines');
  return {
    onPo: sql<number>`(${new QueryBuilder()
      .select({ total: sql`coalesce(sum(${onPo.onPo}), 0)` })
      .from(onPo)
      .where(and(eq(onPo.inventoryItemId, inventoryItemId), eq(onPo.siteId, siteId)))})`.mapWith(Number),
    requested: sql<number>`(${new QueryBuilder()
      .select({ total: sql`coalesce(sum(${requested.requested}), 0)` })
      .from(requested)
      .where(and(eq(requested.inventoryItemId, inventoryItemId), eq(requested.siteId, siteId)))})`.mapWith(Number),
    incomingTransfer: sql<number>`(${new QueryBuilder()
      .select({ total: sql`coalesce(sum(${incoming.incomingTransfer}), 0)` })
      .from(incoming)
      .where(and(eq(incoming.inventoryItemId, inventoryItemId), eq(incoming.siteId, siteId)))})`.mapWith(Number),
    committed: sql<number>`(${new QueryBuilder()
      .select({ total: sql`coalesce(sum(${committed.committed}), 0)` })
      .from(committed)
      .where(and(eq(committed.inventoryItemId, inventoryItemId), eq(committed.siteId, siteId)))})`.mapWith(Number),
  };
}

const siteOnOrderLines = unionAll(
  openOnPoLines(),
  requestedLines(),
  incomingTransferLines(),
  committedTransferLines(),
).as('site_on_order_lines');

// What is already coming to each site for each item and what it has promised away, added up once over the open POs,
// purchases and transfers, so a filter or list over a whole site costs what is open there rather than every line its
// items ever had. Join it on item and site (siteOnOrderJoin) and read it through siteOnOrder; a left join nothing reads
// is dropped by the planner, so a query can always carry it
export const siteOnOrderByItem = new QueryBuilder()
  .select({
    inventoryItemId: siteOnOrderLines.inventoryItemId,
    siteId: siteOnOrderLines.siteId,
    onPo: sql<number>`sum(${siteOnOrderLines.onPo})`.as('on_po'),
    requested: sql<number>`sum(${siteOnOrderLines.requested})`.as('requested'),
    incomingTransfer: sql<number>`sum(${siteOnOrderLines.incomingTransfer})`.as('incoming_transfer'),
    committed: sql<number>`sum(${siteOnOrderLines.committed})`.as('committed'),
  })
  .from(siteOnOrderLines)
  .groupBy(siteOnOrderLines.inventoryItemId, siteOnOrderLines.siteId)
  .as('site_on_order');

// The join condition that lines siteOnOrderByItem up with an item at a site
export function siteOnOrderJoin(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn): SQL {
  return and(eq(siteOnOrderByItem.inventoryItemId, inventoryItemId), eq(siteOnOrderByItem.siteId, siteId)) as SQL;
}

// The joined on-order quantities, 0 where nothing is on order
export const siteOnOrder: SiteOnOrderSql = {
  onPo: sql<number>`coalesce(${siteOnOrderByItem.onPo}, 0)`.mapWith(Number),
  requested: sql<number>`coalesce(${siteOnOrderByItem.requested}, 0)`.mapWith(Number),
  incomingTransfer: sql<number>`coalesce(${siteOnOrderByItem.incomingTransfer}, 0)`.mapWith(Number),
  committed: sql<number>`coalesce(${siteOnOrderByItem.committed}, 0)`.mapWith(Number),
};

export const PurchaseItemBucketValues = {
  NOT_ALLOCATED: 'NOT_ALLOCATED',
  NEEDS_QUOTATIONS: 'NEEDS_QUOTATIONS',
  ALLOCATED: 'ALLOCATED',
  READY: 'READY',
  ON_DRAFT: 'ON_DRAFT',
  ORDERED: 'ORDERED',
  IN_TRANSIT: 'IN_TRANSIT',
  RECEIVED: 'RECEIVED',
  INVOICED: 'INVOICED',
} as const;

export type PurchaseItemBucket = (typeof PurchaseItemBucketValues)[keyof typeof PurchaseItemBucketValues];

// The condition an outer purchase item meets in a bucket: quantity still to allocate (and, where the purchase requires
// quotations, short of them), allocated but not released, released with quantity ready to put on a PO, on a PO not yet
// sent, ordered but not on its way, on its way, received but not invoiced, or fully invoiced
export const purchaseItemBucketCondition = (
  bucket: PurchaseItemBucket,
  quoting: { required: boolean; minimum: number; today: string },
): SQL => {
  const progress = purchaseItemProgress;
  const notAllocated = sql`${purchaseItems.primaryQty} > ${progress.allocated()}`;
  switch (bucket) {
    case PurchaseItemBucketValues.NOT_ALLOCATED:
      return notAllocated;
    case PurchaseItemBucketValues.NEEDS_QUOTATIONS:
      return quoting.required
        ? sql`${notAllocated} and ${progress.quotingSuppliers(quoting.today)} < ${quoting.minimum}`
        : sql`false`;
    case PurchaseItemBucketValues.ALLOCATED:
      return sql`${purchaseItems.releasedAt} is null and ${progress.allocated()} > 0`;
    case PurchaseItemBucketValues.READY:
      return readyToOrder();
    case PurchaseItemBucketValues.ON_DRAFT:
      return sql`${progress.onDraft()} > 0`;
    case PurchaseItemBucketValues.ORDERED:
      return sql`${progress.ordered()} > ${progress.received()} + ${progress.inTransit()}`;
    case PurchaseItemBucketValues.IN_TRANSIT:
      return sql`${progress.inTransit()} > 0`;
    case PurchaseItemBucketValues.RECEIVED:
      return sql`${progress.received()} > ${progress.invoiced()}`;
    case PurchaseItemBucketValues.INVOICED:
      return sql`${progress.invoiced()} >= ${purchaseItems.primaryQty}`;
  }
};

// The condition a row of the item list (an allocation of a purchase item, or the item alone while it has none) meets in a
// bucket, over the lateral allocationRowProgress and the joined purchase: its item still to allocate; allocated and not
// released; released with quantity still to put on a PO on a purchase still receiving (direct types included, which
// are received rather than ordered); on a PO not yet sent; ordered but not on its way; on its way; received but not
// invoiced; or invoiced in full. Quotations are a purchase's own matter, so the list has no rows short of them
export function allocationRowBucketCondition(bucket: PurchaseItemBucket): SQL {
  const progress = allocationRowProgress;
  const isAllocation = isNotNull(purchaseItemAllocations.id);
  switch (bucket) {
    case PurchaseItemBucketValues.NOT_ALLOCATED:
      return sql`${purchaseItems.primaryQty} > ${purchaseItemProgress.allocated()}`;
    case PurchaseItemBucketValues.NEEDS_QUOTATIONS:
      return sql`false`;
    case PurchaseItemBucketValues.ALLOCATED:
      return and(isAllocation, isNull(purchaseItems.releasedAt)) as SQL;
    case PurchaseItemBucketValues.READY:
      return and(
        isAllocation,
        isNotNull(purchaseItems.releasedAt),
        isNull(purchases.receivingClosedAt),
        sql`${purchaseItemAllocations.primaryUomQty} > ${progress.scheduled}`,
      ) as SQL;
    case PurchaseItemBucketValues.ON_DRAFT:
      return sql`${progress.drafted} + ${progress.awaitingApproval} > 0`;
    case PurchaseItemBucketValues.ORDERED:
      return sql`${progress.ordered} > ${progress.received} + ${progress.inTransit}`;
    case PurchaseItemBucketValues.IN_TRANSIT:
      return sql`${progress.inTransit} > 0`;
    case PurchaseItemBucketValues.RECEIVED:
      return sql`${progress.received} > ${progress.invoiced}`;
    case PurchaseItemBucketValues.INVOICED:
      return and(isAllocation, sql`${progress.invoiced} >= ${purchaseItemAllocations.primaryUomQty}`) as SQL;
  }
}

// The kinds of document that move a purchase item once it is ordered
export const PurchaseItemDocumentTypeValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  SUPPLIER_BILLING: 'SUPPLIER_BILLING',
  STOCK_TRANSFER: 'STOCK_TRANSFER',
  STOCK_TRANSFER_ISSUE: 'STOCK_TRANSFER_ISSUE',
  STOCK_TRANSFER_RECEIPT: 'STOCK_TRANSFER_RECEIPT',
} as const;
export type PurchaseItemDocumentType =
  (typeof PurchaseItemDocumentTypeValues)[keyof typeof PurchaseItemDocumentTypeValues];

// One branch of the item's documents: a document line on a PO line an allocation of the item is scheduled on, with its
// document, its supplier and its quantity in the item's primary unit
const documentLines = (
  type: PurchaseItemDocumentType,
  line: { id: SQL; documentId: SQL; documentNumber: SQL; status: SQL; date: SQL; supplierId: SQL; primaryQty: SQL },
) => ({
  lineId: sql<string>`${line.id}`.as('line_id'),
  purchaseItemId: sql<string>`${purchaseItemAllocations.purchaseItemId}`.as('purchase_item_id'),
  type: sql<PurchaseItemDocumentType>`${type}::text`.as('type'),
  documentId: sql<string>`${line.documentId}`.as('document_id'),
  documentNumber: sql<string>`${line.documentNumber}`.as('document_number'),
  status: sql<string>`${line.status}::text`.as('status'),
  date: sql<string>`${line.date}::date::text`.as('date'),
  supplierId: sql<string>`${line.supplierId}`.as('supplier_id'),
  primaryQty: sql<number>`${line.primaryQty}`.as('primary_qty'),
});

const scheduledAllocation = eq(purchaseOrderScheduleLines.purchaseItemAllocationId, purchaseItemAllocations.id);

const transferredAllocation = eq(stockTransferItems.purchaseItemAllocationId, purchaseItemAllocations.id);

// Every document line that moves a purchase item: its PO lines, the inbound delivery lines, goods receipt items and
// supplier invoice lines on them, its stock transfer lines and the issue and receipt lines on them (a receipt line's
// status is whether it was received or written off); filter on purchaseItemId
export const purchaseItemDocuments = unionAll(
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.PURCHASE_ORDER, {
        id: sql`${purchaseOrderItems.id}`,
        documentId: sql`${purchaseOrders.id}`,
        documentNumber: sql`${purchaseOrders.poNumber}`,
        status: sql`${purchaseOrders.status}`,
        date: sql`${purchaseOrders.orderDate}`,
        supplierId: sql`${purchaseOrders.supplierId}`,
        primaryQty: sql`${purchaseOrderScheduleLines.primaryUomQty}`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(purchaseOrderScheduleLines, scheduledAllocation)
    .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderScheduleLines.purchaseOrderItemId))
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId)),
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.INBOUND_DELIVERY, {
        id: sql`${inboundDeliveryLines.id}`,
        documentId: sql`${inboundDeliveries.id}`,
        documentNumber: sql`${inboundDeliveries.deliveryNumber}`,
        status: sql`${inboundDeliveries.status}`,
        date: sql`${inboundDeliveries.expectedDeliveryDate}`,
        supplierId: sql`${inboundDeliveries.supplierId}`,
        primaryQty: sql`${inboundDeliveryLines.primaryUomQty}`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(purchaseOrderScheduleLines, scheduledAllocation)
    .innerJoin(
      inboundDeliveryLines,
      eq(inboundDeliveryLines.purchaseOrderItemId, purchaseOrderScheduleLines.purchaseOrderItemId),
    )
    .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId)),
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.GOODS_RECEIPT, {
        id: sql`${goodsReceiptItems.id}`,
        documentId: sql`${goodsReceipts.id}`,
        documentNumber: sql`${goodsReceipts.grNumber}`,
        status: sql`${goodsReceipts.status}`,
        date: sql`${goodsReceipts.receivedDate}`,
        supplierId: sql`${goodsReceipts.supplierId}`,
        primaryQty: sql`${goodsReceiptItems.receivedPrimaryQty}`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(purchaseOrderScheduleLines, scheduledAllocation)
    .innerJoin(
      goodsReceiptItems,
      eq(goodsReceiptItems.purchaseOrderItemId, purchaseOrderScheduleLines.purchaseOrderItemId),
    )
    .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId)),
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.SUPPLIER_BILLING, {
        id: sql`${supplierBillingLines.id}`,
        documentId: sql`${supplierBilling.id}`,
        documentNumber: sql`${supplierBilling.documentNumber}`,
        status: sql`${supplierBilling.status}`,
        date: sql`${supplierBilling.documentDate}`,
        supplierId: sql`${supplierBilling.supplierId}`,
        primaryQty: sql`coalesce(${supplierBillingLines.invoicedPrimaryQty}, 0)`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(purchaseOrderScheduleLines, scheduledAllocation)
    .innerJoin(
      supplierBillingLines,
      and(
        eq(supplierBillingLines.purchaseOrderItemId, purchaseOrderScheduleLines.purchaseOrderItemId),
        eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
      ),
    )
    .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId)),
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.STOCK_TRANSFER, {
        id: sql`${stockTransferItems.id}`,
        documentId: sql`${stockTransfers.id}`,
        documentNumber: sql`${stockTransfers.transferNumber}`,
        status: sql`${stockTransfers.status}`,
        date: sql`coalesce(${stockTransfers.requestedAt}, ${stockTransfers.createdAt})`,
        supplierId: sql`${stockTransfers.supplierId}`,
        primaryQty: sql`${stockTransferItems.stockQty}`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(stockTransferItems, transferredAllocation)
    .innerJoin(stockTransfers, eq(stockTransfers.id, stockTransferItems.stockTransferId)),
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.STOCK_TRANSFER_ISSUE, {
        id: sql`${stockTransferIssueLines.id}`,
        documentId: sql`${stockTransferIssues.id}`,
        documentNumber: sql`${stockTransferIssues.issueNumber}`,
        status: sql`case when ${stockTransferIssues.reversedAt} is null then ${stockTransferIssues.documentType}::text else 'REVERSED' end`,
        date: sql`${stockTransferIssues.issueDate}`,
        supplierId: sql`${stockTransfers.supplierId}`,
        primaryQty: sql`${stockTransferIssueLines.stockQty}`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(stockTransferItems, transferredAllocation)
    .innerJoin(stockTransfers, eq(stockTransfers.id, stockTransferItems.stockTransferId))
    .innerJoin(stockTransferIssueLines, eq(stockTransferIssueLines.stockTransferItemId, stockTransferItems.id))
    .innerJoin(stockTransferIssues, eq(stockTransferIssues.id, stockTransferIssueLines.issueId)),
  new QueryBuilder()
    .select(
      documentLines(PurchaseItemDocumentTypeValues.STOCK_TRANSFER_RECEIPT, {
        id: sql`${stockTransferReceiptLines.id}`,
        documentId: sql`${stockTransferReceipts.id}`,
        documentNumber: sql`${stockTransferReceipts.receiptNumber}`,
        status: sql`${stockTransferReceiptLines.lineType}`,
        date: sql`${stockTransferReceipts.receiptDate}`,
        supplierId: sql`${stockTransfers.supplierId}`,
        primaryQty: sql`${stockTransferReceiptLines.stockQty}`,
      }),
    )
    .from(purchaseItemAllocations)
    .innerJoin(stockTransferItems, transferredAllocation)
    .innerJoin(stockTransfers, eq(stockTransfers.id, stockTransferItems.stockTransferId))
    .innerJoin(stockTransferIssueLines, eq(stockTransferIssueLines.stockTransferItemId, stockTransferItems.id))
    .innerJoin(stockTransferReceiptLines, eq(stockTransferReceiptLines.issueLineId, stockTransferIssueLines.id))
    .innerJoin(stockTransferReceipts, eq(stockTransferReceipts.id, stockTransferReceiptLines.receiptId)),
).as('purchase_item_documents');
