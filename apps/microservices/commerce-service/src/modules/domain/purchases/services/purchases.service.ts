import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, desc, eq, inArray, isNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, ForbiddenException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type Purchase,
  PurchaseQuotationChangeTypeValues,
  PurchaseStatusValues,
  purchaseItemAllocations,
  purchaseItems,
  purchases,
} from '@/db/schema';
import {
  type PurchaseAction,
  PurchaseActionValues,
  PurchaseDto,
  PurchaseStatusLabels,
  type SitePurchaseView,
  SitePurchaseViewValues,
} from '../dto/entity/purchase.dto';
import { PurchaseTableRowDto } from '../dto/entity/purchase-table-row.dto';
import type { ChangePurchaseMinQuotationsDto } from '../dto/request/change-purchase-min-quotations.dto';
import type { CreatePurchaseDto } from '../dto/request/create-purchase.dto';
import type { PurchaseBlockers, PurchaseFulfilmentFacts, PurchaseState } from '../repositories/purchases.repository';
import { type PurchaseRow, PurchasesDomainRepository } from '../repositories/purchases.repository';

type ActionPurchase = PurchaseState & Pick<Purchase, 'quotationsRequired' | 'receivingClosedAt'>;

type SiteActionPurchase = PurchaseState & Pick<Purchase, 'siteId'>;

export type PurchaseSite = Pick<Purchase, 'purchasingOrganizationId'> & { siteId: string };

@Injectable()
export class PurchasesDomainService {
  private readonly logger = new Logger(PurchasesDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    purchaseNumber: { column: purchases.purchaseNumber, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    status: { column: purchases.status, type: 'string' },
    purchasingGroupId: {
      multiExpression: (values, operator) => {
        const hasGroup = sql`EXISTS (SELECT 1 FROM ${purchaseItems} WHERE ${purchaseItems.purchaseId} = ${purchases.id} AND ${inArray(purchaseItems.purchasingGroupId, values)})`;
        return operator === FilterOperators.IS_NOT_ANY_OF ? sql`NOT ${hasGroup}` : hasGroup;
      },
      type: 'string',
    },
    raisedBySiteId: {
      multiExpression: (values, operator) => {
        const isRaisedBy = sql`coalesce(${inArray(purchases.siteId, values)}, false)`;
        return operator === FilterOperators.IS_NOT_ANY_OF ? sql`NOT ${isRaisedBy}` : isRaisedBy;
      },
      type: 'string',
    },
    siteId: {
      expression: (value, operator) => {
        const hasSite = sql`EXISTS (SELECT 1 FROM ${purchaseItems} WHERE ${purchaseItems.purchaseId} = ${purchases.id} AND ${purchaseItems.siteId} = ${String(value)})`;
        return operator === FilterOperators.NOT_EQUALS ? sql`NOT ${hasSite}` : hasSite;
      },
      type: 'string',
    },
    supplierId: {
      expression: (value, operator) => {
        const isAllocated = sql`EXISTS (SELECT 1 FROM ${purchaseItemAllocations} INNER JOIN ${purchaseItems} ON ${purchaseItems.id} = ${purchaseItemAllocations.purchaseItemId} WHERE ${purchaseItems.purchaseId} = ${purchases.id} AND ${purchaseItemAllocations.supplierId} = ${String(value)})`;
        return operator === FilterOperators.NOT_EQUALS ? sql`NOT ${isAllocated}` : isAllocated;
      },
      type: 'string',
    },
  };
  private static readonly SORT_FIELD_MAP: FieldMap = {
    ...PurchasesDomainService.SEARCH_FIELD_MAP,
    status: { column: purchases.status, type: 'string' },
    createdAt: { column: purchases.createdAt, type: 'string' },
  };
  private static readonly STATUS_LABEL: SQL<string> = sql<string>`CASE ${purchases.status} ${sql.join(
    Object.entries(PurchaseStatusLabels).map(([status, label]) => sql`WHEN ${status} THEN ${label}`),
    sql` `,
  )} END`;

  constructor(private readonly repository: PurchasesDomainRepository) {}

  // Opens a purchase in the request's purchasing organization, or a site's own purchase in the serving purchasing
  // organization it names, holding items for that site alone; its items can be quoted and allocated as soon as they are
  // added, each by the purchasing group of the item at its site
  async create(dto: CreatePurchaseDto, site?: PurchaseSite): Promise<Purchase> {
    const purchaseNumber = await this.repository.generatePurchaseNumber();
    const purchase = await this.repository.create({
      purchaseNumber,
      purchasingOrganizationId: site?.purchasingOrganizationId,
      siteId: site?.siteId,
      quotationsRequired: dto.quotationsRequired,
      minQuotations: dto.minQuotations,
      notes: dto.notes,
    });
    this.logger.log(`Created purchase ${purchaseNumber} in purchasing org ${purchase.purchasingOrganizationId}`);
    return purchase;
  }

  // Changes the notes of an open or closed purchase; a null note clears them
  async changeNotes(purchase: PurchaseRow, notes: string | null): Promise<SuccessResponseDto> {
    if (purchase.status !== PurchaseStatusValues.CLOSED) this.repository.assertOpen(purchase, 'Cannot Change Notes');
    await this.repository.update(purchase.id, { notes });
    this.logger.log(`Changed the notes of purchase ${purchase.purchaseNumber}`);
    return { success: true, message: `Notes of "${purchase.purchaseNumber}" changed.` };
  }

  // Starts requiring quotations, at the given minimum per item, on an open purchase none of whose items is released yet,
  // recording who did it
  async enableQuotations(
    purchase: PurchaseRow,
    minQuotations: number,
    blockers: PurchaseBlockers,
    userId: string | null,
  ): Promise<SuccessResponseDto> {
    if (blockers.enableQuotations) {
      throw new ConflictException({ label: 'Cannot Enable Quotations', detail: blockers.enableQuotations });
    }
    await this.repository.transaction(async () => {
      await this.repository.update(purchase.id, { quotationsRequired: true, minQuotations });
      await this.repository.recordQuotationChange({
        purchaseId: purchase.id,
        type: PurchaseQuotationChangeTypeValues.ENABLED,
        toMinQuotations: minQuotations,
        changedBy: userId,
      });
    });
    this.logger.log(`Purchase ${purchase.purchaseNumber} requires ${minQuotations} quotations per item`);
    return {
      success: true,
      message: `"${purchase.purchaseNumber}" now requires ${pluralize('posted quotation', minQuotations, true)} per item.`,
    };
  }

  // Stops requiring quotations on an open purchase, recording who did it and why
  async disableQuotations(purchase: PurchaseRow, reason: string, userId: string | null): Promise<SuccessResponseDto> {
    this.assertQuotationsRequired(purchase, 'Cannot Disable Quotations');
    await this.repository.transaction(async () => {
      await this.repository.update(purchase.id, { quotationsRequired: false });
      await this.repository.recordQuotationChange({
        purchaseId: purchase.id,
        type: PurchaseQuotationChangeTypeValues.DISABLED,
        fromMinQuotations: purchase.minQuotations,
        reason,
        changedBy: userId,
      });
    });
    this.logger.log(`Purchase ${purchase.purchaseNumber} no longer requires quotations`);
    return { success: true, message: `"${purchase.purchaseNumber}" no longer requires quotations.` };
  }

  // Changes how many posted quotations each item of an open purchase needs before it is released, recording who did it;
  // lowering it needs a reason
  async changeMinQuotations(
    purchase: PurchaseRow,
    dto: ChangePurchaseMinQuotationsDto,
    userId: string | null,
  ): Promise<SuccessResponseDto> {
    this.assertQuotationsRequired(purchase, 'Cannot Change Minimum');
    if (dto.minQuotations === purchase.minQuotations) {
      throw new BadRequestException({
        label: 'Minimum Unchanged',
        detail: `"${purchase.purchaseNumber}" already requires ${pluralize('quotation', dto.minQuotations, true)} per item.`,
        errors: [{ field: 'minQuotations', message: 'Same as the current minimum' }],
      });
    }
    if (dto.minQuotations < purchase.minQuotations && !dto.reason) {
      throw new BadRequestException({
        label: 'Reason Required',
        detail: 'Say why fewer quotations are enough; lowering the minimum is recorded.',
        errors: [{ field: 'reason', message: 'Reason is required to lower the minimum' }],
      });
    }
    await this.repository.transaction(async () => {
      await this.repository.update(purchase.id, { minQuotations: dto.minQuotations });
      await this.repository.recordQuotationChange({
        purchaseId: purchase.id,
        type: PurchaseQuotationChangeTypeValues.MINIMUM_CHANGED,
        fromMinQuotations: purchase.minQuotations,
        toMinQuotations: dto.minQuotations,
        reason: dto.reason ?? null,
        changedBy: userId,
      });
    });
    this.logger.log(
      `Purchase ${purchase.purchaseNumber} minimum quotations ${purchase.minQuotations} → ${dto.minQuotations}`,
    );
    return {
      success: true,
      message: `"${purchase.purchaseNumber}" now requires ${pluralize('posted quotation', dto.minQuotations, true)} per item.`,
    };
  }

  // Cancels an open purchase nothing of which is received or invoiced; the caller takes its schedule lines off their POs
  // in the same transaction
  async cancel(purchase: PurchaseRow, reason: string, blockers: PurchaseBlockers): Promise<void> {
    if (blockers.cancel) throw new ConflictException({ label: 'Cannot Cancel Purchase', detail: blockers.cancel });
    await this.repository.update(purchase.id, {
      status: PurchaseStatusValues.CANCELLED,
      cancelledAt: new Date(),
      cancelReason: reason,
    });
    this.logger.log(`Cancelled purchase ${purchase.purchaseNumber}`);
  }

  // Closes an open purchase for receiving with an optional reason once something is received, in the caller's
  // transaction; the caller takes what is still open off its POs, and it completes once what it received is invoiced
  async close(purchase: PurchaseRow, reason: string | null, blockers: PurchaseBlockers): Promise<void> {
    if (blockers.close) throw new ConflictException({ label: 'Cannot Close Purchase', detail: blockers.close });
    await this.repository.update(purchase.id, {
      status: PurchaseStatusValues.CLOSED,
      receivingClosedAt: new Date(),
      closeReason: reason,
    });
    this.logger.log(`Closed purchase ${purchase.purchaseNumber} for receiving`);
  }

  // Completes an open or closed purchase once something is received and nothing is left to allocate, put on a PO, on a draft PO,
  // open on a sent PO, on its way, in a draft receipt or invoice or to invoice — what is unallocated or unordered no
  // longer counts once it is closed for receiving — in the caller's transaction; returns whether it did
  async completeIfDone(
    purchase: PurchaseState & Pick<Purchase, 'id' | 'receivingClosedAt'>,
    facts: PurchaseFulfilmentFacts,
  ): Promise<boolean> {
    const isLive = purchase.status === PurchaseStatusValues.OPEN || purchase.status === PurchaseStatusValues.CLOSED;
    if (!isLive || !this.isDone(purchase, facts)) return false;
    await this.repository.update(purchase.id, { status: PurchaseStatusValues.COMPLETED, completedAt: new Date() });
    this.logger.log(`Completed purchase ${purchase.purchaseNumber}`);
    return true;
  }

  // Returns one purchase
  async findById(id: string): Promise<PurchaseDto> {
    return PurchaseDto.from(await this.repository.findDetailOrThrow(id));
  }

  // Returns one page of purchases with their progress through their step
  async findForTable(state: TableState): Promise<{ result: PurchaseTableRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PurchasesDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, PurchasesDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, PurchasesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(purchases.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(PurchaseTableRowDto.from), count };
  }

  // Returns one page of a site's purchases: those it raised, or the purchasing organizations' purchases holding items
  // for it
  async findForSiteTable(
    siteId: string,
    view: SitePurchaseView,
    state: TableState,
  ): Promise<{ result: PurchaseTableRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PurchasesDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const inView =
      view === SitePurchaseViewValues.RAISED_HERE
        ? eq(purchases.siteId, siteId)
        : and(
            isNull(purchases.siteId),
            sql`EXISTS (SELECT 1 FROM ${purchaseItems} WHERE ${purchaseItems.purchaseId} = ${purchases.id} AND ${purchaseItems.siteId} = ${siteId})`,
          );

    const { result, count } = await this.repository.findForTable({
      where: and(
        inView,
        FilterProcessor.buildWhere(state.filters, PurchasesDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, PurchasesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(purchases.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(PurchaseTableRowDto.from), count };
  }

  // Returns paginated purchase options, newest first; the `stage` description is the purchase's status
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: purchases.id } },
      label: { default: 'purchaseNumber', allowed: { purchaseNumber: purchases.purchaseNumber } },
      description: { default: 'stage', allowed: { stage: PurchasesDomainService.STATUS_LABEL } },
      searchKeys: ['purchaseNumber'],
      orderBy: {
        default: 'newest',
        allowed: { newest: { by: purchases.createdAt, direction: 'desc' }, number: purchases.purchaseNumber },
      },
    });
  }

  // Explains what keeps each purchase-level action from running, or null when it may: delete while nothing is released;
  // cancel while nothing is received or invoiced, on its way or in a draft receipt or invoice; close once something is
  // received and nothing is on its way or in a draft; release while an item is not released; requiring quotations before
  // any item is released. Once closed for receiving only completing is left
  blockersOf(purchase: ActionPurchase, facts: PurchaseFulfilmentFacts): PurchaseBlockers {
    if (purchase.status !== PurchaseStatusValues.OPEN && purchase.status !== PurchaseStatusValues.CLOSED) {
      const state = `"${purchase.purchaseNumber}" is ${PurchaseStatusLabels[purchase.status].toLowerCase()}.`;
      return { enableQuotations: state, release: state, close: state, cancel: state, delete: state };
    }
    const onTheWay = facts.inTransit > 0 ? 'A delivery is on its way; receive or cancel it first.' : null;
    const draft = facts.hasDraftReceiptOrInvoice
      ? 'A draft goods receipt or supplier invoice is open; post or delete it first.'
      : null;
    const isReceivedOrInvoiced = facts.received > 0 || facts.invoiced > 0;
    const otherGroups =
      facts.otherGroupsLineCount > 0
        ? `Other purchasing groups buy ${pluralize('line', facts.otherGroupsLineCount, true)} on it; only a buyer for all of them can do this.`
        : null;
    if (purchase.receivingClosedAt) {
      const closed = `"${purchase.purchaseNumber}" is closed for receiving; it completes once what it received is invoiced.`;
      return { enableQuotations: closed, release: closed, close: closed, cancel: closed, delete: closed };
    }
    return {
      enableQuotations: purchase.quotationsRequired
        ? 'Quotations are already required.'
        : facts.releasedCount > 0
          ? `${pluralize('item', facts.releasedCount, true)} already released without quotations; quotations can only be required before the first is released.`
          : null,
      release: facts.unreleasedCount > 0 ? null : 'Every item is released already.',
      delete: otherGroups ?? (facts.releasedCount > 0 ? 'Items are released for ordering; cancel it instead.' : null),
      cancel:
        otherGroups ??
        (isReceivedOrInvoiced ? 'Goods are received or invoiced; close the purchase instead.' : (onTheWay ?? draft)),
      close: otherGroups ?? (facts.received > 0 ? (onTheWay ?? draft) : 'Nothing is received yet; cancel it instead.'),
    };
  }

  // Lists the actions an open purchase offers: notes at any time; items, allocations and quotations while it is still
  // receiving; the rest unless something blocks them
  availableActions(purchase: ActionPurchase, blockers: PurchaseBlockers): PurchaseAction[] {
    if (purchase.status === PurchaseStatusValues.CLOSED) return [PurchaseActionValues.CHANGE_NOTES];
    if (purchase.status !== PurchaseStatusValues.OPEN) return [];
    const actions: PurchaseAction[] = [
      PurchaseActionValues.CHANGE_NOTES,
      PurchaseActionValues.EDIT_ITEMS,
      ...(purchase.quotationsRequired
        ? [
            PurchaseActionValues.REQUEST_QUOTATION,
            PurchaseActionValues.CHANGE_MIN_QUOTATIONS,
            PurchaseActionValues.DISABLE_QUOTATIONS,
          ]
        : []),
      PurchaseActionValues.EDIT_ALLOCATIONS,
    ];
    if (!blockers.enableQuotations) actions.push(PurchaseActionValues.ENABLE_QUOTATIONS);
    if (!blockers.release) actions.push(PurchaseActionValues.RELEASE_ITEMS);
    if (!blockers.close) actions.push(PurchaseActionValues.CLOSE);
    if (!blockers.cancel) actions.push(PurchaseActionValues.CANCEL);
    if (!blockers.delete) actions.push(PurchaseActionValues.DELETE);
    return actions;
  }

  // Explains what keeps each of a site's purchase-level actions from running, or null when it may: only the purchase the
  // site raised changes, and of it the site only cancels, while it is open and nothing of it is allocated to a supplier;
  // quotations, releasing, closing and deleting stay with the purchasing organization
  siteBlockersOf(purchase: SiteActionPurchase, siteId: string, hasAllocations: boolean): PurchaseBlockers {
    if (purchase.siteId !== siteId) {
      const notRaisedHere = `"${purchase.purchaseNumber}" was raised by the purchasing organization; only it changes it.`;
      return {
        enableQuotations: notRaisedHere,
        release: notRaisedHere,
        close: notRaisedHere,
        cancel: notRaisedHere,
        delete: notRaisedHere,
      };
    }
    const purchasingOrgOnly = 'Only the purchasing organization buying it does this.';
    const cancel =
      purchase.status !== PurchaseStatusValues.OPEN
        ? `"${purchase.purchaseNumber}" is ${PurchaseStatusLabels[purchase.status].toLowerCase()}.`
        : hasAllocations
          ? 'Items are allocated to suppliers; ask the purchasing organization to cancel it.'
          : null;
    return {
      enableQuotations: purchasingOrgOnly,
      release: purchasingOrgOnly,
      close: purchasingOrgOnly,
      cancel,
      delete: purchasingOrgOnly,
    };
  }

  // Lists the actions a site has on a purchase it raised: notes while it is open or closed, its items while it is open,
  // and cancelling unless something blocks it; none on the purchasing organization's purchases
  siteAvailableActions(purchase: SiteActionPurchase, siteId: string, blockers: PurchaseBlockers): PurchaseAction[] {
    if (purchase.siteId !== siteId) return [];
    if (purchase.status === PurchaseStatusValues.CLOSED) return [PurchaseActionValues.CHANGE_NOTES];
    if (purchase.status !== PurchaseStatusValues.OPEN) return [];
    const actions: PurchaseAction[] = [PurchaseActionValues.CHANGE_NOTES, PurchaseActionValues.EDIT_ITEMS];
    if (!blockers.cancel) actions.push(PurchaseActionValues.CANCEL);
    return actions;
  }

  // Rejects a site acting on a purchase it did not raise (403); it still sees the purchasing organization's purchases
  // holding items for it
  assertRaisedBySite(purchase: SiteActionPurchase, siteId: string): void {
    if (purchase.siteId === siteId) return;
    throw new ForbiddenException({
      label: 'Not Raised Here',
      detail: `"${purchase.purchaseNumber}" was raised by the purchasing organization; only it changes it.`,
    });
  }

  // Rejects a site's action the purchase's state blocks (409)
  assertSiteMay(blocker: string | null, label: string): void {
    if (blocker === null) return;
    throw new ConflictException({ label, detail: blocker });
  }

  // Deletes an open purchase none of whose items is released, its items and allocations going with it on the foreign key
  async delete(purchase: PurchaseRow, blockers: PurchaseBlockers): Promise<void> {
    if (blockers.delete) throw new ConflictException({ label: 'Cannot Delete Purchase', detail: blockers.delete });
    await this.repository.delete(purchase.id, eq(purchases.status, PurchaseStatusValues.OPEN));
    this.logger.log(`Deleted purchase ${purchase.purchaseNumber}`);
  }

  // Whether nothing is left open on a purchase that received something: allocating and ordering count only while it is
  // still receiving
  private isDone(purchase: Pick<Purchase, 'receivingClosedAt'>, facts: PurchaseFulfilmentFacts): boolean {
    const isFullyOrdered = purchase.receivingClosedAt !== null || (facts.unallocated <= 0 && facts.toOrder <= 0);
    return (
      facts.received > 0 &&
      isFullyOrdered &&
      facts.onDraft <= 0 &&
      facts.openOnOrder <= 0 &&
      facts.inTransit <= 0 &&
      facts.toInvoice <= 0 &&
      !facts.hasDraftReceiptOrInvoice
    );
  }

  // Rejects changing the quotation requirement of a purchase that is not open or does not require quotations (409)
  private assertQuotationsRequired(purchase: PurchaseRow, label: string): void {
    this.repository.assertOpen(purchase, label);
    if (purchase.quotationsRequired) return;
    throw new ConflictException({ label, detail: `"${purchase.purchaseNumber}" does not require quotations.` });
  }
}
