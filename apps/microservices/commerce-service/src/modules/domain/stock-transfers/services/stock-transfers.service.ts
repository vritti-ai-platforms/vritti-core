import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc, eq, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type NewStockTransfer,
  PurchaseTypeValues,
  parties,
  type StockTransfer,
  type StockTransferStatus,
  StockTransferStatusValues,
  stockTransfers,
} from '@/db/schema';
import { StockTransferDto, StockTransferStatusLabels } from '../dto/entity/stock-transfer.dto';
import {
  type StockTransferAction,
  StockTransferActionValues,
  type StockTransferBlockers,
} from '../dto/entity/stock-transfer-actions.dto';
import { StockTransferCountsDto } from '../dto/entity/stock-transfer-counts.dto';
import { inTransitOf, remainingOf } from '../dto/entity/stock-transfer-item-row.dto';
import { StockTransferRowDto } from '../dto/entity/stock-transfer-row.dto';
import { type StockTransferView, StockTransferViewValues } from '../dto/request/stock-transfers-table-query.dto';
import { StockTransferItemsDomainRepository } from '../repositories/stock-transfer-items.repository';
import {
  type IntercompanyTerms,
  type StockTransferRow,
  StockTransfersDomainRepository,
} from '../repositories/stock-transfers.repository';

export type NewStockTransferInput = {
  siteId: string;
  legalEntityId: string;
  supplierId: string;
  supplyingSiteId: string;
  supplyingLegalEntityId: string;
  purchasingOrganizationId: string;
  purchasingGroupId: string | null;
  notes?: string | null;
};

// What a request needs to know of the two sites now: their tax registrations and their legal entities' currencies
export type StockTransferRequestSites = {
  supplyingRegistrationId: string | null;
  receivingRegistrationId: string | null;
  supplyingCurrencyCode: string;
  receivingCurrencyCode: string;
};

@Injectable()
export class StockTransfersDomainService {
  private readonly logger = new Logger(StockTransfersDomainService.name);

  private static readonly SORT_FIELD_MAP: FieldMap = {
    transferNumber: { column: stockTransfers.transferNumber, type: 'string' },
    status: { column: stockTransfers.status, type: 'string' },
    requestedAt: { column: stockTransfers.requestedAt, type: 'string' },
    createdAt: { column: stockTransfers.createdAt, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    status: { column: stockTransfers.status, type: 'string' },
    supplierId: { column: stockTransfers.supplierId, type: 'string' },
    supplyingSiteId: { column: stockTransfers.supplyingSiteId, type: 'string' },
    siteId: { column: stockTransfers.siteId, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    transferNumber: { column: stockTransfers.transferNumber, type: 'string' },
    supplierName: { column: parties.displayName, type: 'string' },
  };

  constructor(
    private readonly repository: StockTransfersDomainRepository,
    private readonly itemsRepository: StockTransferItemsDomainRepository,
  ) {}

  // Raises a draft transfer at the receiving site, refusing a second draft from the same supplier for the same purchasing
  // group (none for one the site raises by hand)
  async create(input: NewStockTransferInput): Promise<StockTransfer> {
    const draft = await this.repository.findOpenDraft({
      siteId: input.siteId,
      supplierId: input.supplierId,
      purchasingGroupId: input.purchasingGroupId,
    });
    if (draft) {
      throw new ConflictException({
        label: 'Draft Transfer Exists',
        detail: `"${draft.transferNumber}" is still a draft from this supplier; add the items to it instead.`,
        errors: [{ field: 'supplierId', message: `Draft ${draft.transferNumber} is open` }],
      });
    }
    const transferNumber = await this.repository.generateTransferNumber();
    const transfer = await this.repository.create({
      siteId: input.siteId,
      legalEntityId: input.legalEntityId,
      supplierId: input.supplierId,
      supplyingSiteId: input.supplyingSiteId,
      supplyingLegalEntityId: input.supplyingLegalEntityId,
      purchasingOrganizationId: input.purchasingOrganizationId,
      purchasingGroupId: input.purchasingGroupId,
      transferNumber,
      notes: input.notes,
    });
    this.logger.log(`Created stock transfer ${transfer.transferNumber}`);
    return transfer;
  }

  // Changes a draft transfer's notes
  async changeNotes(transfer: StockTransferRow, notes: string | null, blockers: StockTransferBlockers): Promise<void> {
    this.assertMay(blockers.edit, 'Cannot Change Transfer');
    await this.updateOrThrow(transfer, [StockTransferStatusValues.DRAFT], { notes });
  }

  // Requests a draft transfer from its supplying site, snapshotting both sites' tax registrations and, from another legal
  // entity, the markup and payment term the receiving legal entity enrolled the supplier on
  async request(
    transfer: StockTransferRow,
    sites: StockTransferRequestSites,
    userId: string,
    blockers: StockTransferBlockers,
  ): Promise<void> {
    this.assertMay(blockers.request, 'Cannot Request Transfer');
    const terms = isIntercompany(transfer) ? await this.requireIntercompanyTerms(transfer, sites) : null;
    await this.updateOrThrow(transfer, [StockTransferStatusValues.DRAFT], {
      status: StockTransferStatusValues.REQUESTED,
      supplyingRegistrationId: sites.supplyingRegistrationId,
      receivingRegistrationId: sites.receivingRegistrationId,
      transferMarkupPercent: terms ? terms.transferMarkupPercent : null,
      paymentTermId: terms ? terms.paymentTermId : null,
      requestedAt: new Date(),
      requestedBy: userId,
    });
    this.logger.log(`Requested stock transfer ${transfer.transferNumber}`);
  }

  // Cancels a whole transfer nothing of which is issued, with a reason
  async cancel(
    transfer: StockTransferRow,
    reason: string,
    userId: string,
    blockers: StockTransferBlockers,
  ): Promise<void> {
    this.assertMay(blockers.cancel, 'Cannot Cancel Transfer');
    await this.updateOrThrow(transfer, [StockTransferStatusValues.DRAFT, StockTransferStatusValues.REQUESTED], {
      status: StockTransferStatusValues.CANCELLED,
      cancelledAt: new Date(),
      cancelledBy: userId,
      cancelReason: reason,
    });
    this.logger.log(`Cancelled stock transfer ${transfer.transferNumber}`);
  }

  // Closes a requested transfer once nothing is left to issue or on its way: completed when something was issued,
  // cancelled when every item was cancelled before any of it was
  async settle(transferId: string, userId: string): Promise<void> {
    const transfer = await this.findDetailOrThrow(transferId);
    if (transfer.status !== StockTransferStatusValues.REQUESTED) return;
    const items = await this.itemsRepository.findAllOfTransfer(transferId);
    const isOpen = items.some((item) => remainingOf(item).greaterThan(0) || inTransitOf(item).greaterThan(0));
    if (isOpen) return;
    const issuedAny = items.some((item) => new Decimal(item.issuedQty).greaterThan(0));
    const now = new Date();
    await this.repository.updateInStatus(
      transferId,
      [StockTransferStatusValues.REQUESTED],
      issuedAny
        ? { status: StockTransferStatusValues.COMPLETED, completedAt: now }
        : {
            status: StockTransferStatusValues.CANCELLED,
            cancelledAt: now,
            cancelledBy: userId,
            cancelReason: 'Every item was cancelled.',
          },
    );
    this.logger.log(`Settled stock transfer ${transfer.transferNumber}: ${issuedAny ? 'completed' : 'cancelled'}`);
  }

  // Returns how many items, issues and receipts a transfer has
  findCounts(transfer: StockTransferRow, issues: number, receipts: number): StockTransferCountsDto {
    return StockTransferCountsDto.from({ items: transfer.itemCount, issues, receipts });
  }

  // Refuses an internal supplier not enrolled for stock transfers in the purchasing organization, or blocked there
  async assertEnrolledForTransfers(supplierId: string, purchasingOrganizationId: string): Promise<void> {
    const enrollment = await this.repository.findEnrollment(supplierId, purchasingOrganizationId);
    if (!enrollment || enrollment.purchaseType !== PurchaseTypeValues.STOCK_TRANSFER || !enrollment.isActive) {
      throw new BadRequestException({
        label: 'Supplier Not Enrolled',
        detail: 'This site supplies by stock transfer only once it is enrolled for it in the purchasing organization.',
        errors: [{ field: 'supplierId', message: 'Not enrolled for stock transfers here' }],
      });
    }
    if (enrollment.purchasingBlocked) {
      throw new ConflictException({
        label: 'Purchasing Blocked',
        detail: 'The purchasing organization has blocked buying from this supplier.',
        errors: [{ field: 'supplierId', message: 'Purchasing blocked' }],
      });
    }
  }

  // Returns one transfer either of its sites sees
  async findById(id: string): Promise<StockTransferDto> {
    return StockTransferDto.from(await this.findDetailOrThrow(id));
  }

  // The terms a transfer between legal entities is sold on, refusing one that can't be: the supplier not enrolled in the
  // receiving legal entity or held there, a site without a tax registration (a sale between companies needs both), the
  // legal entities in different countries or trading in different currencies
  async requireIntercompanyTerms(
    transfer: StockTransferRow,
    sites: StockTransferRequestSites,
  ): Promise<IntercompanyTerms> {
    const terms = await this.repository.findIntercompanyTerms(transfer.supplierId, transfer.legalEntityId);
    if (!terms) {
      throw new BadRequestException({
        label: 'Not Enrolled in the Legal Entity',
        detail: `${transfer.supplierCode} is a site of another legal entity; enroll it in the receiving legal entity with a payment term and transfer markup first.`,
      });
    }
    if (!terms.isActive || terms.postingBlocked) {
      throw new BadRequestException({
        label: terms.isActive ? 'Posting Blocked' : 'Supplier Inactive',
        detail: terms.isActive
          ? `The receiving legal entity has blocked posting invoices of ${transfer.supplierCode}.`
          : `${transfer.supplierCode} is inactive in the receiving legal entity.`,
      });
    }
    if (!sites.supplyingRegistrationId || !sites.receivingRegistrationId) {
      throw new BadRequestException({
        label: 'Tax Registration Needed',
        detail: `Stock sold to another legal entity travels on a tax invoice naming both companies' registrations; register the ${sites.supplyingRegistrationId ? 'receiving' : 'supplying'} site first.`,
      });
    }
    const countries = await this.repository.findLegalEntityCountries([
      transfer.supplyingLegalEntityId,
      transfer.legalEntityId,
    ]);
    const supplyingCountry = countries.get(transfer.supplyingLegalEntityId);
    if (!supplyingCountry || supplyingCountry !== countries.get(transfer.legalEntityId)) {
      throw new BadRequestException({
        label: 'Different Countries',
        detail: "Transfers between legal entities in different countries are exports; they aren't supported.",
      });
    }
    if (sites.supplyingCurrencyCode !== sites.receivingCurrencyCode) {
      throw new BadRequestException({
        label: 'Different Currencies',
        detail: `The supplying legal entity keeps its books in ${sites.supplyingCurrencyCode} and the receiving one in ${sites.receivingCurrencyCode}; transfers between them aren't supported.`,
      });
    }
    return terms;
  }

  // Loads a transfer with its supplier, registrations and progress, or refuses an unknown one
  async findDetailOrThrow(id: string): Promise<StockTransferRow> {
    const transfer = await this.repository.findDetail(id);
    if (!transfer) throw new NotFoundException('Stock transfer not found.');
    return transfer;
  }

  // Returns one page of the transfers to the site, or of those it supplies once they are requested
  async findForTable(
    siteId: string,
    view: StockTransferView,
    state: TableState,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    const inView =
      view === StockTransferViewValues.INCOMING
        ? eq(stockTransfers.siteId, siteId)
        : and(
            eq(stockTransfers.supplyingSiteId, siteId),
            inArray(stockTransfers.status, [StockTransferStatusValues.REQUESTED, StockTransferStatusValues.COMPLETED]),
          );
    return this.findPage(inView, state);
  }

  // Returns one page of the purchasing organization's transfers, only those of the caller's purchasing groups when the
  // caller is limited to some (a transfer raised by a site, with no group, then stays out)
  findForPurchasingOrgTable(
    purchasingOrganizationId: string,
    purchasingGroupIds: string | undefined,
    state: TableState,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    return this.findPage(
      and(
        eq(stockTransfers.purchasingOrganizationId, purchasingOrganizationId),
        purchasingGroupIds ? inArray(stockTransfers.purchasingGroupId, purchasingGroupIds.split(',')) : undefined,
      ),
      state,
    );
  }

  // Explains what keeps each action from running for the caller's site, or null when it may: the receiving site edits,
  // requests, deletes and cancels its drafts and receives what is on its way; the supplying site issues what is requested
  blockersOf(transfer: StockTransferRow, siteId: string): StockTransferBlockers {
    const status = `"${transfer.transferNumber}" is ${StockTransferStatusLabels[transfer.status].toLowerCase()}.`;
    const isDraft = transfer.status === StockTransferStatusValues.DRAFT;
    const isRequested = transfer.status === StockTransferStatusValues.REQUESTED;
    const issued = new Decimal(transfer.progress.issuedQty);
    const inTransit = issued.minus(transfer.progress.receivedQty).minus(transfer.progress.writtenOffQty);
    const remaining = new Decimal(transfer.progress.requestedQty).minus(transfer.progress.cancelledQty).minus(issued);

    const issue =
      transfer.supplyingSiteId !== siteId
        ? 'Only the supplying site issues stock.'
        : !isRequested
          ? status
          : remaining.lessThanOrEqualTo(0)
            ? 'Every item is issued or cancelled.'
            : null;
    if (transfer.siteId !== siteId) {
      const receivingOnly = 'Only the receiving site does this.';
      return {
        edit: receivingOnly,
        request: receivingOnly,
        cancel: receivingOnly,
        delete: receivingOnly,
        receive: receivingOnly,
        issue,
      };
    }
    return {
      edit: isDraft ? null : status,
      request: !isDraft ? status : transfer.itemCount === 0 ? 'Add an item first.' : null,
      cancel:
        !isDraft && !isRequested
          ? status
          : issued.greaterThan(0)
            ? 'Stock is already issued; cancel the items left to issue instead.'
            : null,
      delete: isDraft ? null : status,
      receive: !isRequested ? status : inTransit.lessThanOrEqualTo(0) ? 'Nothing is in transit.' : null,
      issue,
    };
  }

  // Explains what keeps each action from running for a purchasing organization, or null when it may: it requests its own
  // drafts and cancels its own transfers nothing of which is issued, in the caller's purchasing groups; the sites do the
  // rest
  blockersForPurchasingOrg(
    transfer: StockTransferRow,
    purchasingOrganizationId: string,
    purchasingGroupIds: string | undefined,
  ): StockTransferBlockers {
    const status = `"${transfer.transferNumber}" is ${StockTransferStatusLabels[transfer.status].toLowerCase()}.`;
    const isDraft = transfer.status === StockTransferStatusValues.DRAFT;
    const isRequested = transfer.status === StockTransferStatusValues.REQUESTED;
    const isCallersGroup =
      !purchasingGroupIds ||
      (transfer.purchasingGroupId !== null && purchasingGroupIds.split(',').includes(transfer.purchasingGroupId));
    const notOurs =
      transfer.purchasingOrganizationId !== purchasingOrganizationId
        ? 'Another purchasing organization raised this transfer.'
        : !isCallersGroup
          ? 'Its purchasing group is not one of yours.'
          : null;
    const receivingOnly = 'Only the receiving site does this.';
    return {
      edit: receivingOnly,
      request: notOurs !== null ? notOurs : !isDraft ? status : transfer.itemCount === 0 ? 'It has no items.' : null,
      cancel:
        notOurs !== null
          ? notOurs
          : !isDraft && !isRequested
            ? status
            : new Decimal(transfer.progress.issuedQty).greaterThan(0)
              ? 'Stock is already issued; the receiving site cancels the items left to issue instead.'
              : null,
      delete: receivingOnly,
      receive: receivingOnly,
      issue: 'Only the supplying site issues stock.',
    };
  }

  // The actions nothing blocks
  availableActions(blockers: StockTransferBlockers): StockTransferAction[] {
    return Object.values(StockTransferActionValues).filter(
      (action) => blockers[action.toLowerCase() as Lowercase<StockTransferAction>] === null,
    );
  }

  // Refuses an action a blocker holds back, naming why
  assertMay(blocker: string | null, label: string): void {
    if (blocker === null) return;
    throw new ConflictException({ label, detail: blocker });
  }

  // Deletes a draft transfer, its items going with it on the foreign key
  async delete(transfer: StockTransferRow, blockers: StockTransferBlockers): Promise<SuccessResponseDto> {
    this.assertMay(blockers.delete, 'Cannot Delete Transfer');
    await this.repository.delete(transfer.id, eq(stockTransfers.status, StockTransferStatusValues.DRAFT));
    this.logger.log(`Deleted stock transfer ${transfer.transferNumber}`);
    return { success: true, message: `Transfer "${transfer.transferNumber}" deleted.` };
  }

  // Deletes a draft transfer left without items, returning its number, or null when it still has some or is past its
  // draft
  async deleteIfEmptyDraft(transferId: string): Promise<string | null> {
    const transfer = await this.findDetailOrThrow(transferId);
    if (transfer.status !== StockTransferStatusValues.DRAFT || transfer.itemCount > 0) return null;
    await this.repository.delete(transfer.id);
    this.logger.log(`Deleted empty draft stock transfer ${transfer.transferNumber}`);
    return transfer.transferNumber;
  }

  // Updates the transfer while it is still in one of the statuses, refusing one another request just moved on
  private async updateOrThrow(
    transfer: StockTransferRow,
    statuses: StockTransferStatus[],
    data: Partial<NewStockTransfer>,
  ): Promise<void> {
    if (await this.repository.updateInStatus(transfer.id, statuses, data)) return;
    throw new ConflictException({
      label: 'Transfer Changed',
      detail: `"${transfer.transferNumber}" changed meanwhile; reload it and try again.`,
    });
  }

  // Reads one page of the transfers in scope, filtered, searched and sorted as the table state asks, newest first
  private async findPage(
    scope: SQL | undefined,
    state: TableState,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, StockTransfersDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: and(
        scope,
        FilterProcessor.buildWhere(state.filters, StockTransfersDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, StockTransfersDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(stockTransfers.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(StockTransferRowDto.from), count };
  }
}

// Whether the transfer goes from a site of one legal entity to a site of another: a sale between the two companies
export function isIntercompany(transfer: Pick<StockTransfer, 'legalEntityId' | 'supplyingLegalEntityId'>): boolean {
  return transfer.legalEntityId !== transfer.supplyingLegalEntityId;
}
