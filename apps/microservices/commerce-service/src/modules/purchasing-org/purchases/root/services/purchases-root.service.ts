import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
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
import type { PurchaseRefDto } from '@domain/purchases/dto/request/purchase-ref.dto';
import type { RejectPurchaseDto } from '@domain/purchases/dto/request/reject-purchase.dto';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseActivityActionValues, purchaseActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import type { NatsHeaders, NatsSiteContext } from '@vritti/platform/tenancy';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';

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
    private readonly progressService: PurchaseProgressService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Opens a draft purchase in the request's purchasing organization, its items each for a site of it and bought by that
  // site's purchasing group for the item once a user who may approve purchases approves it. Given one of its sites, the
  // purchase is handed to that site instead, as the site's own draft it changes and submits for approval
  async create(
    dto: CreatePurchaseDto,
    headers: NatsHeaders,
    sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ id: string; purchaseNumber: string }>> {
    const forSite = dto.siteId
      ? {
          siteId: this.purchasesRepository.requireSiteOf(sites, dto.siteId).siteId,
          purchasingOrganizationId: headers.purchasingOrgId,
        }
      : undefined;
    const purchase = await this.database.runInTransaction(async () => {
      const created = await this.purchasesService.create(dto, forSite);
      await this.activitiesService.record(purchaseActivitySubject(created.id), {
        action: PurchaseActivityActionValues.CREATED,
        params: {},
      });
      return created;
    });
    this.logger.log(`purchases.create — ${purchase.purchaseNumber}${forSite ? `, for site ${forSite.siteId}` : ''}`);
    return {
      success: true,
      message: `Purchase "${purchase.purchaseNumber}" created.`,
      data: { id: purchase.id, purchaseNumber: purchase.purchaseNumber },
    };
  }

  // Changes an open purchase's notes
  async changeNotes(dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const changes = changesBetween({ notes: purchase.notes }, { notes: dto.notes });
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.changeNotes(purchase, dto.notes);
      if (changes.length > 0) {
        await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
          action: PurchaseActivityActionValues.NOTES_CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Requires quotations on a purchase none of whose items is released yet
  async enableQuotations(dto: EnablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.enableQuotations(purchase, dto.minQuotations, blockers);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.QUOTATIONS_REQUIRED,
        params: { minQuotations: dto.minQuotations },
      });
      return result;
    });
  }

  // Stops requiring quotations on an open purchase, with why
  async disableQuotations(dto: DisablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.disableQuotations(purchase);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.QUOTATIONS_NOT_REQUIRED,
        params: { reason: dto.reason },
      });
      return result;
    });
  }

  // Changes how many posted quotations each item needs before it is released
  async changeMinQuotations(dto: ChangePurchaseMinQuotationsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.changeMinQuotations(purchase, dto);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.MIN_QUOTATIONS_CHANGED,
        params: { reason: dto.reason ?? null },
        changes: [{ field: 'minQuotations', from: purchase.minQuotations, to: dto.minQuotations }],
      });
      return result;
    });
  }

  // Closes a purchase for receiving once something is received: what it still has on draft POs comes off them and what is
  // open on sent ones is cancelled, allocations never ordered go and every item is lowered to what is ordered of it; it
  // completes once what it received is invoiced
  async close(dto: ClosePurchaseDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    this.purchasesRepository.assertClosable(blockers);
    const scheduleLines = await this.scheduleLinesService.findForPurchase(purchase.id);
    await this.database.runInTransaction(async () => {
      await this.purchasesService.close(purchase, dto.reason ?? null, blockers);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.CLOSED,
        params: { reason: dto.reason ?? null },
      });
      const change = await this.orderingService.withdrawScheduleLines(scheduleLines);
      await this.allocationsService.removeUnscheduled(purchase.id);
      await this.itemsService.lowerToOrdered(purchase.id);
      await this.progressService.notifyPurchases([purchase.id]);
      await this.progressService.notifyOrderLines(change.purchaseOrderItemIds);
    });
    this.logger.log(`purchases.close — ${purchase.purchaseNumber}, schedule lines: ${scheduleLines.length}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" closed; nothing more is expected.` };
  }

  // Cancels an open purchase nothing of which is received or invoiced, with a reason: what it has on draft POs comes off
  // them and what is open on sent ones is cancelled, leaving other purchases' lines on the same POs as they are
  async cancel(dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    const scheduleLines = await this.scheduleLinesService.findForPurchase(purchase.id);
    await this.database.runInTransaction(async () => {
      await this.purchasesService.cancel(purchase, dto.reason, blockers);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.CANCELLED,
        params: { reason: dto.reason },
      });
      const change = await this.orderingService.withdrawScheduleLines(scheduleLines);
      await this.progressService.notifyOrderLines(change.purchaseOrderItemIds);
    });
    this.logger.log(`purchases.cancel — ${purchase.purchaseNumber}, schedule lines: ${scheduleLines.length}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" cancelled.` };
  }

  // Sends a draft or rejected purchase of the purchasing organization's own, holding at least one item, for approval
  async submit(dto: PurchaseRefDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    this.purchasesService.assertNotBlocked(blockers.submit, 'Cannot Submit Purchase');
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.submit(purchase);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.SUBMITTED,
        params: {},
      });
      return result;
    });
  }

  // Takes a submitted purchase of the purchasing organization's own back to a draft, before it is approved
  async withdraw(dto: PurchaseRefDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    this.purchasesService.assertNotBlocked(blockers.withdraw, 'Cannot Withdraw Purchase');
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.withdraw(purchase);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.WITHDRAWN,
        params: {},
      });
      return result;
    });
  }

  // Approves an open purchase holding at least one item — a draft, submitted or rejected one alike, the purchasing
  // organization's own or a site's; it is fixed for whoever raised it from then on and bought from here
  async approve(dto: PurchaseRefDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    this.purchasesService.assertNotBlocked(blockers.approve, 'Cannot Approve Purchase');
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.approve(purchase);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.APPROVED,
        params: {},
      });
      return result;
    });
  }

  // Sends a submitted purchase back to whoever raised it with a reason, for them to change and submit again
  async reject(dto: RejectPurchaseDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(dto.id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    this.purchasesService.assertNotBlocked(blockers.reject, 'Cannot Reject Purchase');
    return this.database.runInTransaction(async () => {
      const result = await this.purchasesService.reject(purchase, dto.reason);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.REJECTED,
        params: { reason: dto.reason },
      });
      return result;
    });
  }

  // Returns one purchase
  findById(id: string): Promise<PurchaseDto> {
    return this.purchasesService.findById(id);
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  async findCounts(id: string): Promise<PurchaseCountsDto> {
    return PurchaseCountsDto.from(await this.purchasesRepository.findCountsOrThrow(id));
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  async findProgress(id: string): Promise<PurchaseProgressDto> {
    return PurchaseProgressDto.from(await this.purchasesRepository.findProgressOrThrow(id));
  }

  // Returns the actions a purchase offers and why the others are blocked
  async findActions(id: string): Promise<PurchaseActionsDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    return PurchaseActionsDto.from(this.purchasesService.availableActions(purchase, blockers), blockers);
  }

  // Deletes an open purchase none of whose items is released or was ever put on a PO
  async delete(id: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findForActionOrThrow(id);
    const blockers = this.purchasesService.blockersOf(purchase, purchase.facts);
    await this.database.runInTransaction(async () => {
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.DELETED,
        params: {},
      });
      await this.purchasesService.delete(purchase, blockers);
    });
    this.logger.log(`purchases.delete — ${purchase.purchaseNumber}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" deleted.` };
  }
}
