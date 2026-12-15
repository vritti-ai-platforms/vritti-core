import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc, eq, inArray } from '@vritti/api-sdk/drizzle-orm';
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
import { type StockTransferRow, StockTransfersDomainRepository } from '../repositories/stock-transfers.repository';

export type NewStockTransferInput = {
  siteId: string;
  legalEntityId: string;
  supplierId: string;
  supplyingSiteId: string;
  supplyingLegalEntityId: string;
  purchasingOrganizationId: string;
  notes?: string | null;
};

export type StockTransferRegistrations = {
  supplyingRegistrationId: string | null;
  receivingRegistrationId: string | null;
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

  // Raises a draft transfer at the receiving site, refusing a second draft from the same supplier
  async create(input: NewStockTransferInput): Promise<StockTransfer> {
    const draft = await this.repository.findOpenDraft(input.siteId, input.supplierId);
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

  // Requests a draft transfer from its supplying site, snapshotting both sites' tax registrations
  async request(
    transfer: StockTransferRow,
    registrations: StockTransferRegistrations,
    userId: string,
    blockers: StockTransferBlockers,
  ): Promise<void> {
    this.assertMay(blockers.request, 'Cannot Request Transfer');
    await this.updateOrThrow(transfer, [StockTransferStatusValues.DRAFT], {
      status: StockTransferStatusValues.REQUESTED,
      supplyingRegistrationId: registrations.supplyingRegistrationId,
      receivingRegistrationId: registrations.receivingRegistrationId,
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
    const orderBy = FilterProcessor.buildOrderBy(state.sort, StockTransfersDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const inView =
      view === StockTransferViewValues.INCOMING
        ? eq(stockTransfers.siteId, siteId)
        : and(
            eq(stockTransfers.supplyingSiteId, siteId),
            inArray(stockTransfers.status, [StockTransferStatusValues.REQUESTED, StockTransferStatusValues.COMPLETED]),
          );
    const { result, count } = await this.repository.findForTable({
      where: and(
        inView,
        FilterProcessor.buildWhere(state.filters, StockTransfersDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, StockTransfersDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(stockTransfers.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(StockTransferRowDto.from), count };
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
}
