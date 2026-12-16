import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseDto } from '@domain/purchases/dto/entity/purchase.dto';
import { PurchaseActionsDto } from '@domain/purchases/dto/entity/purchase-actions.dto';
import { PurchaseCountsDto } from '@domain/purchases/dto/entity/purchase-counts.dto';
import { PurchaseProgressDto } from '@domain/purchases/dto/entity/purchase-progress.dto';
import type { CancelPurchaseDto } from '@domain/purchases/dto/request/cancel-purchase.dto';
import type { ChangePurchaseMinQuotationsDto } from '@domain/purchases/dto/request/change-purchase-min-quotations.dto';
import type { ChangePurchaseNotesDto } from '@domain/purchases/dto/request/change-purchase-notes.dto';
import type { ClosePurchaseDto } from '@domain/purchases/dto/request/close-purchase.dto';
import type { CreatePurchaseDto } from '@domain/purchases/dto/request/create-purchase.dto';
import type { DisablePurchaseQuotationsDto } from '@domain/purchases/dto/request/disable-purchase-quotations.dto';
import type { EnablePurchaseQuotationsDto } from '@domain/purchases/dto/request/enable-purchase-quotations.dto';
import {
  type PurchaseBlockers,
  type PurchaseRow,
  PurchasesDomainRepository,
} from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { StockTransferOrderingService } from '@/modules/site/purchase-ordering/services/stock-transfer-ordering.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchasesQuotationsService } from '../../quotations/services/purchases-quotations.service';

@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly transferOrderingService: StockTransferOrderingService,
    private readonly progressService: PurchaseProgressService,
    private readonly purchaseQuotationsService: PurchasesQuotationsService,
  ) {}

  // Opens a purchase in the request's purchasing organization; its items, each for a site of it and bought by that
  // site's purchasing group for the item, can be quoted and allocated as soon as they are added
  async create(dto: CreatePurchaseDto): Promise<CreateResponseDto<{ id: string; purchaseNumber: string }>> {
    const purchase = await this.purchasesService.create(dto);
    this.logger.log(`purchases.create — ${purchase.purchaseNumber}`);
    return {
      success: true,
      message: `Purchase "${purchase.purchaseNumber}" created.`,
      data: { id: purchase.id, purchaseNumber: purchase.purchaseNumber },
    };
  }

  // Changes an open purchase's notes
  async changeNotes(dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    return this.purchasesService.changeNotes(purchase, dto.notes);
  }

  // Requires quotations on a purchase none of whose items is released yet
  async enableQuotations(dto: EnablePurchaseQuotationsDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const blockers = await this.findBlockers(purchase);
    return this.purchasesService.enableQuotations(purchase, dto.minQuotations, blockers, headers.userId || null);
  }

  // Stops requiring quotations on an open purchase, with why
  async disableQuotations(dto: DisablePurchaseQuotationsDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    return this.purchasesService.disableQuotations(purchase, dto.reason, headers.userId || null);
  }

  // Changes how many posted quotations each item needs before it is released
  async changeMinQuotations(dto: ChangePurchaseMinQuotationsDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    return this.purchasesService.changeMinQuotations(purchase, dto, headers.userId || null);
  }

  // Closes a purchase for receiving once something is received: what it still has on draft POs comes off them and what is
  // open on sent ones is cancelled, allocations never ordered go and every item is lowered to what is ordered of it; it
  // completes once what it received is invoiced. Its lines come off draft stock transfers and what is left to issue on
  // requested ones is cancelled alike
  async close(dto: ClosePurchaseDto, userId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const blockers = await this.findBlockers(purchase);
    this.purchasesRepository.assertClosable(blockers);
    const scheduleLines = await this.scheduleLinesService.findForPurchase(purchase.id);
    const allocationIds = await this.allocationIdsOf(purchase.id);
    await this.database.runInTransaction(async () => {
      await this.purchasesService.close(purchase, dto.reason ?? null, blockers);
      const change = await this.orderingService.withdrawScheduleLines(scheduleLines);
      await this.transferOrderingService.withdraw(
        allocationIds,
        `Purchase ${purchase.purchaseNumber} closed for receiving.`,
        userId,
      );
      await this.allocationsService.removeUnscheduled(purchase.id);
      await this.itemsService.lowerToOrdered(purchase.id);
      await this.progressService.completeIfDone({ ...purchase, receivingClosedAt: new Date() });
      await this.progressService.notifyOrderLines(change.purchaseOrderItemIds);
    });
    this.logger.log(`purchases.close — ${purchase.purchaseNumber}, schedule lines: ${scheduleLines.length}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" closed; nothing more is expected.` };
  }

  // Cancels an open purchase nothing of which is received or invoiced, with a reason: what it has on draft POs and draft
  // stock transfers comes off them and what is open on sent POs and requested transfers is cancelled, leaving other
  // purchases' lines on the same documents as they are
  async cancel(dto: CancelPurchaseDto, userId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const blockers = await this.findBlockers(purchase);
    const scheduleLines = await this.scheduleLinesService.findForPurchase(purchase.id);
    const allocationIds = await this.allocationIdsOf(purchase.id);
    await this.database.runInTransaction(async () => {
      await this.purchasesService.cancel(purchase, dto.reason, blockers);
      const change = await this.orderingService.withdrawScheduleLines(scheduleLines);
      await this.transferOrderingService.withdraw(
        allocationIds,
        `Purchase ${purchase.purchaseNumber} cancelled.`,
        userId,
      );
      await this.progressService.notifyOrderLines(change.purchaseOrderItemIds);
    });
    this.logger.log(`purchases.cancel — ${purchase.purchaseNumber}, schedule lines: ${scheduleLines.length}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" cancelled.` };
  }

  // Returns one purchase
  findById(id: string): Promise<PurchaseDto> {
    return this.purchasesService.findById(id);
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  async findCounts(id: string): Promise<PurchaseCountsDto> {
    const [counts, quotationCount] = await Promise.all([
      this.purchasesRepository.findCountsOrThrow(id),
      this.purchaseQuotationsService.countForPurchase(id),
    ]);
    return PurchaseCountsDto.from(counts, quotationCount);
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  async findProgress(id: string): Promise<PurchaseProgressDto> {
    return PurchaseProgressDto.from(await this.purchasesRepository.findProgressOrThrow(id));
  }

  // Returns the actions a purchase offers and why the others are blocked
  async findActions(id: string): Promise<PurchaseActionsDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const blockers = await this.findBlockers(purchase);
    return PurchaseActionsDto.from(this.purchasesService.availableActions(purchase, blockers), blockers);
  }

  // Explains from its fulfilment what keeps each purchase-level action from running
  async findBlockers(purchase: PurchaseRow): Promise<PurchaseBlockers> {
    const facts = await this.purchasesRepository.findFulfilmentFacts(purchase.id);
    return this.purchasesService.blockersOf(purchase, facts);
  }

  // Deletes an open purchase none of whose items is released or was ever put on a PO
  async delete(id: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const blockers = await this.findBlockers(purchase);
    const scheduleLines = await this.scheduleLinesService.findForPurchase(purchase.id);
    if (scheduleLines.length > 0) {
      throw new ConflictException({
        label: 'Cannot Delete Purchase',
        detail: `Items of "${purchase.purchaseNumber}" were put on purchase orders; cancel it instead.`,
      });
    }
    await this.purchasesService.delete(purchase, blockers);
    this.logger.log(`purchases.delete — ${purchase.purchaseNumber}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" deleted.` };
  }

  // The ids of a purchase's allocations
  private async allocationIdsOf(purchaseId: string): Promise<string[]> {
    return (await this.allocationsService.findForOrdering({ purchaseId })).map((allocation) => allocation.id);
  }
}
