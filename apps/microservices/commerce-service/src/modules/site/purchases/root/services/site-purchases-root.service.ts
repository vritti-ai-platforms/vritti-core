import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { PurchaseDto, PurchaseOwnership } from '@domain/purchases/dto/entity/purchase.dto';
import { PurchaseActionsDto } from '@domain/purchases/dto/entity/purchase-actions.dto';
import type { PurchaseCountsDto } from '@domain/purchases/dto/entity/purchase-counts.dto';
import type { PurchaseProgressDto } from '@domain/purchases/dto/entity/purchase-progress.dto';
import type { PurchaseTableRowDto } from '@domain/purchases/dto/entity/purchase-table-row.dto';
import type { CancelPurchaseDto } from '@domain/purchases/dto/request/cancel-purchase.dto';
import type { ChangePurchaseNotesDto } from '@domain/purchases/dto/request/change-purchase-notes.dto';
import type { CreateSitePurchaseDto } from '@domain/purchases/dto/request/create-site-purchase.dto';
import type { PurchaseRefDto } from '@domain/purchases/dto/request/purchase-ref.dto';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseActivityActionValues, purchaseActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchasesService } from '@/modules/purchasing-org/purchases/root/services/purchases-root.service';

@Injectable()
export class SitePurchasesService {
  private readonly logger = new Logger(SitePurchasesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchasingOrgPurchasesService: PurchasesService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Raises a purchase at the site in a purchasing organization serving it, for the site's own items, as a draft the site
  // builds and submits; the purchasing organization approves it and buys it from there
  async create(
    dto: CreateSitePurchaseDto,
    headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; purchaseNumber: string }>> {
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    const purchase = await this.database.runInTransaction(async () => {
      const created = await this.purchasesService.create(
        { quotationsRequired: false, notes: dto.notes },
        { siteId: headers.siteId, purchasingOrganizationId: dto.purchasingOrganizationId },
      );
      await this.activitiesService.record(purchaseActivitySubject(created.id), {
        action: PurchaseActivityActionValues.CREATED,
        params: {},
      });
      return created;
    });
    this.logger.log(`site.purchases.create — ${purchase.purchaseNumber}, site: ${headers.siteId}`);
    return {
      success: true,
      message: `Purchase "${purchase.purchaseNumber}" raised.`,
      data: { id: purchase.id, purchaseNumber: purchase.purchaseNumber },
    };
  }

  // Changes the notes of a purchase the site raised, while it is an open draft or rejected
  async changeNotes(dto: ChangePurchaseNotesDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesService.assertRaisedBySite(purchase, headers.siteId);
    this.purchasesService.assertSiteEditable(purchase, 'Cannot Change Notes');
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

  // Cancels an open draft or rejected purchase the site raised, with a reason; nothing of it is bought before approval
  async cancel(dto: CancelPurchaseDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesService.assertRaisedBySite(purchase, headers.siteId);
    const blockers = this.purchasesService.siteBlockersOf(purchase, headers.siteId);
    this.purchasesService.assertNotBlocked(blockers.cancel, 'Cannot Cancel Purchase');
    await this.database.runInTransaction(async () => {
      await this.purchasesService.cancel(purchase, dto.reason, blockers);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.CANCELLED,
        params: { reason: dto.reason },
      });
    });
    this.logger.log(`site.purchases.cancel — ${purchase.purchaseNumber}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" cancelled.` };
  }

  // Sends a draft or rejected purchase the site raised, holding at least one item, to the purchasing organization for
  // approval; the site can't change it from then on unless it withdraws it
  async submit(dto: PurchaseRefDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesService.assertRaisedBySite(purchase, headers.siteId);
    const blockers = this.purchasesService.siteBlockersOf(purchase, headers.siteId);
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

  // Takes a submitted purchase the site raised back to a draft, before the purchasing organization approves it
  async withdraw(dto: PurchaseRefDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesService.assertRaisedBySite(purchase, headers.siteId);
    const blockers = this.purchasesService.siteBlockersOf(purchase, headers.siteId);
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

  // Returns one purchase the site sees: one it raised, or the purchasing organization's
  findById(id: string): Promise<PurchaseDto> {
    return this.purchasingOrgPurchasesService.findById(id);
  }

  // Returns one page of the purchases the site raised, of the purchasing organizations' purchases holding items for it, or
  // of both, each counted over the site's own items
  findForTable(
    siteId: string,
    ownership: PurchaseOwnership | undefined,
    state: TableState,
  ): Promise<{ result: PurchaseTableRowDto[]; count: number }> {
    return this.purchasesService.findForSiteTable(siteId, ownership, state);
  }

  // Counts a purchase's item lines for the site, the suppliers they are allocated to and its requested quotations
  findCounts(id: string): Promise<PurchaseCountsDto> {
    return this.purchasingOrgPurchasesService.findCounts(id);
  }

  // Returns how far the site's items on a purchase have got and where it stands as a whole
  findProgress(id: string): Promise<PurchaseProgressDto> {
    return this.purchasingOrgPurchasesService.findProgress(id);
  }

  // Returns what the site may do with a purchase and why the rest is blocked
  async findActions(id: string, siteId: string): Promise<PurchaseActionsDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const blockers = this.purchasesService.siteBlockersOf(purchase, siteId);
    return PurchaseActionsDto.from(this.purchasesService.siteAvailableActions(purchase, siteId, blockers), blockers);
  }
}
