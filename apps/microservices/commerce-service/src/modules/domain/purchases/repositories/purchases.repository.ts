import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, countDistinct, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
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
  type Purchase,
  type PurchaseApprovalStatus,
  PurchaseApprovalStatusValues,
  PurchaseStatusValues,
  type PurchaseSummary,
  purchaseItemAllocations,
  purchaseItemProgress,
  purchaseItems,
  purchaseNumberSeq,
  purchaseOrderScheduleLines,
  purchaseSummary,
  purchases,
  purchasingGroups,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
  supplierQuotations,
} from '@/db/schema';
import { PurchaseStatusLabels } from '../dto/entity/purchase.dto';

export type PurchaseRow = Purchase & {
  itemCount: number;
};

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

export type PurchaseGroupRef = { id: string; name: string; code: string };

export type PurchaseTableRow = PurchaseRow & {
  progress: PurchaseProgressRow;
  summary: PurchaseSummary | null;
  purchasingGroups: PurchaseGroupRef[];
};

export type PurchaseCountsRow = { itemCount: number; supplierCount: number; quotationCount: number };

export type PurchaseProgressDetailRow = Pick<PurchaseTableRow, 'itemCount' | 'progress' | 'summary'>;

export type PurchaseState = Pick<Purchase, 'purchaseNumber' | 'status'>;

export interface PurchaseBlockers {
  enableQuotations: string | null;
  submit: string | null;
  withdraw: string | null;
  approve: string | null;
  reject: string | null;
  release: string | null;
  close: string | null;
  cancel: string | null;
  delete: string | null;
}

export interface PurchaseFulfilmentFacts {
  itemCount: number;
  unallocated: number;
  // Items with something released, and items not released in full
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
  everScheduled: boolean;
  otherGroupsLineCount: number;
}

export type PurchaseActionRow = PurchaseRow & { facts: PurchaseFulfilmentFacts };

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

  // Counts a purchase's item lines, the distinct suppliers its items are allocated to and the quotations it requested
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
        quotationCount: this.db.$count(supplierQuotations, eq(supplierQuotations.purchaseId, purchases.id)),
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

  // Loads a purchase with its item line count and its fulfilment facts, for deciding which actions it allows
  findForAction(id: string): Promise<PurchaseActionRow | undefined> {
    return this.findById<PurchaseActionRow>(id, { select: { ...this.selection(), facts: this.facts() } });
  }

  // Loads the given purchases with their item line counts and their fulfilment facts
  findForActionByIds(ids: string[]): Promise<PurchaseActionRow[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchaseActionRow>({
      select: { ...this.selection(), facts: this.facts() },
      where: inArray(purchases.id, ids),
    });
  }

  // Loads a purchase's item line count, progress and where it stands
  findProgress(id: string): Promise<PurchaseProgressDetailRow | undefined> {
    return this.findById<PurchaseProgressDetailRow>(id, {
      select: {
        itemCount: this.db.$count(purchaseItems, eq(purchaseItems.purchaseId, purchases.id)),
        progress: this.progress(),
        summary: purchaseSummary(),
      },
    });
  }

  // Returns one page of purchases with their item line counts, their progress and where each stands
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PurchaseTableRow[]; count: number }> {
    return this.findAllAndCount<PurchaseTableRow>({
      select: {
        ...this.selection(),
        progress: this.progress(),
        summary: purchaseSummary(),
        purchasingGroups: this.purchasingGroups(),
      },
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

  // Loads a purchase with its fulfilment facts, throwing when it is out of reach
  async findForActionOrThrow(id: string): Promise<PurchaseActionRow> {
    const purchase = await this.findForAction(id);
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

  // Moves a purchase's approval to the given status when it is still in one of the expected ones, keeping why it was
  // rejected while it stays rejected; refused when someone changed it in the meantime
  async changeApproval(
    purchase: Pick<Purchase, 'id' | 'purchaseNumber'>,
    from: PurchaseApprovalStatus[],
    to: PurchaseApprovalStatus,
    rejectionReason: string | null,
  ): Promise<void> {
    const updated = await this.db
      .update(purchases)
      .set({ approvalStatus: to, rejectionReason })
      .where(and(eq(purchases.id, purchase.id), inArray(purchases.approvalStatus, from)))
      .returning({ id: purchases.id });
    if (updated.length === 0) {
      throw new ConflictException({
        label: 'Approval Changed',
        detail: `"${purchase.purchaseNumber}" changed in the meantime; reload it and try again.`,
      });
    }
  }

  // Rejects an action on a purchase that is no longer open (409)
  assertOpen(purchase: PurchaseState, label: string): void {
    if (purchase.status === PurchaseStatusValues.OPEN) return;
    throw new ConflictException({
      label,
      detail: `"${purchase.purchaseNumber}" is ${PurchaseStatusLabels[purchase.status].toLowerCase()}.`,
    });
  }

  // Rejects buying a purchase that is not approved yet (409)
  assertApproved(purchase: Pick<Purchase, 'purchaseNumber' | 'approvalStatus' | 'siteId'>, label: string): void {
    if (purchase.approvalStatus === PurchaseApprovalStatusValues.APPROVED) return;
    throw new ConflictException({ label, detail: this.notApprovedDetail(purchase) });
  }

  // Why a purchase is not bought yet: still a draft (at its site, for a site's), waiting for approval, or rejected
  notApprovedDetail(purchase: Pick<Purchase, 'purchaseNumber' | 'approvalStatus' | 'siteId'>): string {
    const where = purchase.siteId === null ? '' : ' at its site';
    switch (purchase.approvalStatus) {
      case PurchaseApprovalStatusValues.SUBMITTED:
        return `"${purchase.purchaseNumber}" is waiting for approval; approve it before buying.`;
      case PurchaseApprovalStatusValues.REJECTED:
        return `"${purchase.purchaseNumber}" was rejected${where === '' ? '' : ' and is back with its site'}; approve it before buying.`;
      default:
        return `"${purchase.purchaseNumber}" is still a draft${where}; approve it before buying.`;
    }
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

  // Selects the outer purchase's fulfilment facts as JSON, totalled over its items in primary units: how many items,
  // what is still to allocate, how many items have something released and how many are not released in full, what
  // the allocations hold beyond their schedule lines, what is on draft POs or waiting for approval, open on sent POs,
  // received, invoiced, received and not invoiced and on its way, whether a draft receipt or invoice is open on its PO
  // lines, whether anything of it was ever on a PO and how many items other purchasing groups than the caller's buy
  private facts(): SQL<PurchaseFulfilmentFacts> {
    const progress = purchaseItemProgress;
    const items = this.db
      .select({
        requested: sql<number>`${purchaseItems.primaryQty}`.as('requested'),
        allocated: progress.allocated().as('allocated'),
        released: progress.released().as('released'),
        releasedAt: progress.releasedAt().as('released_at'),
        toOrder: progress.toOrder().as('to_order'),
        onDraft: progress.onDraft().as('on_draft'),
        ordered: progress.ordered().as('ordered'),
        received: progress.received().as('received'),
        invoiced: progress.invoiced().as('invoiced'),
        inTransit: progress.inTransit().as('in_transit'),
        isCallersGroup: callerWritesGroupSql(purchaseItems.purchasingGroupId).as('is_callers_group'),
      })
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, purchases.id))
      .as('fact_items');
    const total = (amount: SQL) => sql`coalesce(sum(${amount}), 0)`;
    const facts = this.db
      .select({
        facts: sql`json_build_object(
          'itemCount', count(*),
          'unallocated', ${total(sql`greatest(${items.requested} - ${items.allocated}, 0)`)},
          'releasedCount', count(*) filter (where ${items.released} > 0),
          'unreleasedCount', count(*) filter (where ${items.releasedAt} is null),
          'toOrder', ${total(sql`${items.toOrder}`)},
          'onDraft', ${total(sql`${items.onDraft}`)},
          'openOnOrder', ${total(sql`greatest(${items.ordered} - ${items.received}, 0)`)},
          'received', ${total(sql`${items.received}`)},
          'invoiced', ${total(sql`${items.invoiced}`)},
          'toInvoice', ${total(sql`greatest(${items.received} - ${items.invoiced}, 0)`)},
          'inTransit', ${total(sql`${items.inTransit}`)},
          'hasDraftReceiptOrInvoice', ${this.hasDraftReceiptOrInvoice()},
          'everScheduled', exists (${this.scheduledLines()}),
          'otherGroupsLineCount', count(*) filter (where not ${items.isCallersGroup})
        )`,
      })
      .from(items);
    return sql<PurchaseFulfilmentFacts>`(${facts})`;
  }

  // The PO lines the outer purchase's allocations are scheduled on
  private scheduledLines() {
    return this.db
      .select({ id: purchaseOrderScheduleLines.purchaseOrderItemId })
      .from(purchaseOrderScheduleLines)
      .innerJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(eq(purchaseItems.purchaseId, purchases.id));
  }

  // Whether a draft goods receipt or a draft supplier invoice counts a PO line one of the outer purchase's allocations is
  // scheduled on
  private hasDraftReceiptOrInvoice(): SQL<boolean> {
    const scheduledLines = this.scheduledLines();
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

  // Selects the purchasing groups the purchase's items are bought by, each once, by name
  private purchasingGroups(): SQL<PurchaseGroupRef[]> {
    const groups = this.db
      .selectDistinct({ id: purchasingGroups.id, name: purchasingGroups.name, code: purchasingGroups.code })
      .from(purchaseItems)
      .innerJoin(purchasingGroups, eq(purchasingGroups.id, purchaseItems.purchasingGroupId))
      .where(eq(purchaseItems.purchaseId, purchases.id))
      .as('purchase_groups');
    const list = this.db
      .select({
        groups: sql`coalesce(json_agg(json_build_object('id', ${groups.id}, 'name', ${groups.name}, 'code', ${groups.code}) order by ${groups.name}), '[]'::json)`,
      })
      .from(groups);
    return sql<PurchaseGroupRef[]>`(${list})`;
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
