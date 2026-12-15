import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { and, countDistinct, eq, getColumns, inArray, isNotNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@vritti/api-sdk/exceptions';
import {
  callerWritesGroupSql,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceipts,
  type NewPurchaseQuotationChange,
  type Purchase,
  PurchaseStatusValues,
  purchaseItemAllocations,
  purchaseItemProgress,
  purchaseItems,
  purchaseNumberSeq,
  purchaseOrderScheduleLines,
  purchaseQuotationChanges,
  purchases,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
} from '@/db/schema';
import { PurchaseStatusLabels } from '../dto/entity/purchase.dto';

export type PurchaseRow = Purchase & { itemCount: number };

export type PurchaseProgressItemRow = {
  requested: number;
  allocated: number;
  ordered: number;
  inTransit: number;
  received: number;
  invoiced: number;
};

export type PurchaseProgressRow = {
  items: PurchaseProgressItemRow[];
};

export type PurchaseTableRow = PurchaseRow & { progress: PurchaseProgressRow };

export type PurchaseCountsRow = { itemCount: number; supplierCount: number };

export type PurchaseProgressDetailRow = Pick<PurchaseTableRow, 'status' | 'itemCount' | 'progress'>;

export type PurchaseState = Pick<Purchase, 'purchaseNumber' | 'status'>;

export interface PurchaseBlockers {
  enableQuotations: string | null;
  release: string | null;
  close: string | null;
  cancel: string | null;
  delete: string | null;
}

export interface PurchaseFulfilmentFacts {
  itemCount: number;
  unallocated: number;
  releasedCount: number;
  unreleasedCount: number;
  toOrder: number;
  onDraft: number;
  openOnOrder: number;
  received: number;
  invoiced: number;
  toInvoice: number;
  inTransit: number;
  hasDraftReceiptOrInvoice: boolean;
  otherGroupsLineCount: number;
}

type PurchaseItemFulfilmentRow = {
  primaryQty: number;
  allocated: number;
  isReleased: boolean;
  toOrder: number;
  onDraft: number;
  ordered: number;
  received: number;
  invoiced: number;
  inTransit: number;
  hasDraftReceiptOrInvoice: boolean;
  isCallersGroup: boolean;
};

@Injectable()
export class PurchasesDomainRepository extends PrimaryBaseRepository<typeof purchases> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchases, { sequence: purchaseNumberSeq });
  }

  // Generates the next sequential purchase number for the current month
  async generatePurchaseNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `PUR-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Loads a purchase with its item line count
  findDetail(id: string): Promise<PurchaseRow | undefined> {
    return this.findById<PurchaseRow>(id, { select: this.selection() });
  }

  // Loads the given purchases with their item line counts
  findDetailsByIds(ids: string[]): Promise<PurchaseRow[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchaseRow>({ select: this.selection(), where: inArray(purchases.id, ids) });
  }

  // Counts a purchase's item lines and the distinct suppliers its items are allocated to
  findCounts(id: string): Promise<PurchaseCountsRow | undefined> {
    const supplierCount = this.db
      .select({ count: countDistinct(purchaseItemAllocations.supplierId) })
      .from(purchaseItemAllocations)
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(eq(purchaseItems.purchaseId, purchases.id));
    return this.findById<PurchaseCountsRow>(id, {
      select: {
        itemCount: this.db.$count(purchaseItems, eq(purchaseItems.purchaseId, purchases.id)),
        supplierCount: sql<number>`(${supplierCount})`.mapWith(Number),
      },
    });
  }

  // Whether any item of the purchase is allocated to a supplier
  async hasAllocations(purchaseId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ one: sql`1` })
      .from(purchaseItemAllocations)
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(eq(purchaseItems.purchaseId, purchaseId))
      .limit(1);
    return row !== undefined;
  }

  // Sums in one query how far a purchase's items have got, in primary units: what is still to allocate, how many items are
  // released, what its allocations hold beyond their schedule lines, what is on draft POs or waiting for approval, open on
  // sent POs, received, invoiced, received and not invoiced and on its way, and whether a draft receipt or invoice is open
  // on a PO line it is scheduled on
  async findFulfilmentFacts(purchaseId: string): Promise<PurchaseFulfilmentFacts> {
    const progress = purchaseItemProgress;
    const rows = await this.db
      .select({
        primaryQty: purchaseItems.primaryQty,
        allocated: progress.allocated(),
        isReleased: sql<boolean>`${isNotNull(purchaseItems.releasedAt)}`,
        toOrder: progress.toOrder(),
        onDraft: progress.onDraft(),
        ordered: progress.ordered(),
        received: progress.received(),
        invoiced: progress.invoiced(),
        inTransit: progress.inTransit(),
        hasDraftReceiptOrInvoice: this.hasDraftReceiptOrInvoice(purchaseId),
        isCallersGroup: callerWritesGroupSql(purchaseItems.purchasingGroupId),
      })
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, purchaseId));
    return this.factsOf(rows as PurchaseItemFulfilmentRow[]);
  }

  // Loads a purchase's status with its item line count and progress
  findProgress(id: string): Promise<PurchaseProgressDetailRow | undefined> {
    return this.findById<PurchaseProgressDetailRow>(id, {
      select: {
        status: purchases.status,
        itemCount: this.db.$count(purchaseItems, eq(purchaseItems.purchaseId, purchases.id)),
        progress: this.progress(),
      },
    });
  }

  // Returns one page of purchases with their item line counts and their progress
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PurchaseTableRow[]; count: number }> {
    return this.findAllAndCount<PurchaseTableRow>({
      select: { ...this.selection(), progress: this.progress() },
      ...options,
    });
  }

  // Rejects closing a purchase that cannot close now: not open, already closed for receiving, nothing received, or goods
  // on their way or a draft open
  assertClosable(blockers: PurchaseBlockers): void {
    if (blockers.close) throw new ConflictException({ label: 'Cannot Close Purchase', detail: blockers.close });
  }

  // Loads a purchase with its item count and quantities, throwing when it is out of reach
  async findDetailOrThrow(id: string): Promise<PurchaseRow> {
    const purchase = await this.findDetail(id);
    if (!purchase) throw new NotFoundException('Purchase not found.');
    return purchase;
  }

  // Counts a purchase's item lines and suppliers, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<PurchaseCountsRow> {
    const counts = await this.findCounts(id);
    if (!counts) throw new NotFoundException('Purchase not found.');
    return counts;
  }

  // Loads a purchase's status, item line count and progress, throwing when it is out of reach
  async findProgressOrThrow(id: string): Promise<PurchaseProgressDetailRow> {
    const progress = await this.findProgress(id);
    if (!progress) throw new NotFoundException('Purchase not found.');
    return progress;
  }

  // Records a change to whether a purchase requires quotations, or to its minimum, with who made it and why
  async recordQuotationChange(change: NewPurchaseQuotationChange): Promise<void> {
    await this.db.insert(purchaseQuotationChanges).values(change);
  }

  // Rejects an action on a purchase that is no longer open (409)
  assertOpen(purchase: PurchaseState, label: string): void {
    if (purchase.status === PurchaseStatusValues.OPEN) return;
    throw new ConflictException({
      label,
      detail: `"${purchase.purchaseNumber}" is ${PurchaseStatusLabels[purchase.status].toLowerCase()}.`,
    });
  }

  // Rejects a purchasing group the caller is not limited to when the caller is limited to some (the comma-separated
  // purchasing group ids of the request; none means every group)
  assertPurchasingGroupAllowed(purchasingGroupId: string | undefined, allowedGroupIds: string | undefined): void {
    if (!purchasingGroupId || this.isPurchasingGroupAllowed(purchasingGroupId, allowedGroupIds)) return;
    throw new ForbiddenException({
      label: 'Purchasing Group Not Yours',
      detail: 'You buy only for your own purchasing groups; pick one of them.',
      errors: [{ field: 'purchasingGroupId', message: 'Not one of your purchasing groups' }],
    });
  }
  // Whether the caller may buy for the purchasing group: they are limited to no groups, or it is one of theirs
  isPurchasingGroupAllowed(purchasingGroupId: string, allowedGroupIds: string | undefined): boolean {
    return !allowedGroupIds || allowedGroupIds.split(',').includes(purchasingGroupId);
  }

  // The purchasing groups the caller is limited to, or null when they buy for every group
  callerPurchasingGroupIds(allowedGroupIds: string | undefined): string[] | null {
    return allowedGroupIds ? allowedGroupIds.split(',') : null;
  }

  // Returns the request's context of a site of its purchasing organization, rejecting a site that is not one of its
  // sites
  requireSiteOf<TSite extends { siteId: string }>(sites: TSite[], siteId: string, field = 'siteId'): TSite {
    const site = sites.find((candidate) => candidate.siteId === siteId);
    if (site) return site;
    throw new BadRequestException({
      label: 'Site Not Served',
      detail: "The site is not one of this purchasing organization's sites.",
      errors: [{ field, message: 'Not a site of this purchasing organization' }],
    });
  }

  // Rejects a change to a document made with another one, which changes only with it (409)
  rejectChangeOutside(document: string, owner: string): never {
    throw new ConflictException({
      label: 'Changes With Its Document',
      detail: `${document} was made with ${owner}; change it there.`,
    });
  }

  // Totals each item's progress into the purchase's fulfilment facts
  private factsOf(rows: PurchaseItemFulfilmentRow[]): PurchaseFulfilmentFacts {
    const sum = (amount: (row: PurchaseItemFulfilmentRow) => Decimal.Value) =>
      rows.reduce((total, row) => total.plus(amount(row)), new Decimal(0)).toNumber();
    const positive = (value: Decimal) => Decimal.max(value, 0);
    return {
      itemCount: rows.length,
      unallocated: sum((row) => positive(new Decimal(row.primaryQty).minus(row.allocated))),
      releasedCount: rows.filter((row) => row.isReleased).length,
      unreleasedCount: rows.filter((row) => !row.isReleased).length,
      toOrder: sum((row) => row.toOrder),
      onDraft: sum((row) => row.onDraft),
      openOnOrder: sum((row) => positive(new Decimal(row.ordered).minus(row.received))),
      received: sum((row) => row.received),
      invoiced: sum((row) => row.invoiced),
      toInvoice: sum((row) => positive(new Decimal(row.received).minus(row.invoiced))),
      inTransit: sum((row) => row.inTransit),
      hasDraftReceiptOrInvoice: rows.some((row) => row.hasDraftReceiptOrInvoice),
      otherGroupsLineCount: rows.filter((row) => !row.isCallersGroup).length,
    };
  }

  // Whether a draft goods receipt or a draft supplier invoice counts a PO line one of the purchase's allocations is
  // scheduled on
  private hasDraftReceiptOrInvoice(purchaseId: string): SQL<boolean> {
    const scheduledLines = this.db
      .select({ id: purchaseOrderScheduleLines.purchaseOrderItemId })
      .from(purchaseOrderScheduleLines)
      .innerJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(eq(purchaseItems.purchaseId, purchaseId));
    const draftReceipt = this.db
      .select({ one: sql`1` })
      .from(goodsReceiptItems)
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .where(
        and(
          eq(goodsReceipts.status, GoodsReceiptStatusValues.DRAFT),
          inArray(goodsReceiptItems.purchaseOrderItemId, scheduledLines),
        ),
      );
    const draftInvoice = this.db
      .select({ one: sql`1` })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          eq(supplierBilling.status, SupplierBillingStatusValues.DRAFT),
          inArray(supplierBillingLines.purchaseOrderItemId, scheduledLines),
        ),
      );
    return sql<boolean>`(exists (${draftReceipt}) or exists (${draftInvoice}))`;
  }

  // Selects a purchase with its item line count
  private selection() {
    return {
      ...getColumns(purchases),
      itemCount: this.db.$count(purchaseItems, eq(purchaseItems.purchaseId, purchases.id)),
    };
  }

  // Selects the purchase's progress as JSON: each item's requested quantity and how much of it is allocated, ordered,
  // on its way, received and invoiced
  private progress(): SQL<PurchaseProgressRow> {
    const items = this.db
      .select({
        progress: sql`json_build_object('items', coalesce(json_agg(json_build_object(
          'requested', ${purchaseItems.primaryQty},
          'allocated', ${purchaseItemProgress.allocated()},
          'ordered', ${purchaseItemProgress.ordered()},
          'inTransit', ${purchaseItemProgress.inTransit()},
          'received', ${purchaseItemProgress.received()},
          'invoiced', ${purchaseItemProgress.invoiced()}
        )), '[]'::json))`,
      })
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, purchases.id));
    return sql<PurchaseProgressRow>`(${items})`;
  }
}
