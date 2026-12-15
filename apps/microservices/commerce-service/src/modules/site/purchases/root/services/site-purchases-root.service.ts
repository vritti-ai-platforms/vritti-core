import type { PurchaseDto, SitePurchaseView } from '@domain/purchases/dto/entity/purchase.dto';
import { PurchaseActionsDto } from '@domain/purchases/dto/entity/purchase-actions.dto';
import type { PurchaseCountsDto } from '@domain/purchases/dto/entity/purchase-counts.dto';
import type { PurchaseProgressDto } from '@domain/purchases/dto/entity/purchase-progress.dto';
import type { PurchaseTableRowDto } from '@domain/purchases/dto/entity/purchase-table-row.dto';
import type { CancelPurchaseDto } from '@domain/purchases/dto/request/cancel-purchase.dto';
import type { ChangePurchaseNotesDto } from '@domain/purchases/dto/request/change-purchase-notes.dto';
import type { CreateSitePurchaseDto } from '@domain/purchases/dto/request/create-site-purchase.dto';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchasesService } from '@/modules/purchasing-org/purchases/root/services/purchases-root.service';

@Injectable()
export class SitePurchasesService {
  private readonly logger = new Logger(SitePurchasesService.name);

  constructor(
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchasingOrgPurchasesService: PurchasesService,
  ) {}

  // Raises a purchase at the site in a purchasing organization serving it, for the site's own items; it buys them from
  // there, while the site adds and changes items until they are allocated
  async create(
    dto: CreateSitePurchaseDto,
    headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; purchaseNumber: string }>> {
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    const purchase = await this.purchasesService.create(
      { quotationsRequired: false, notes: dto.notes },
      { siteId: headers.siteId, purchasingOrganizationId: dto.purchasingOrganizationId },
    );
    this.logger.log(`site.purchases.create — ${purchase.purchaseNumber}, site: ${headers.siteId}`);
    return {
      success: true,
      message: `Purchase "${purchase.purchaseNumber}" raised.`,
      data: { id: purchase.id, purchaseNumber: purchase.purchaseNumber },
    };
  }

  // Changes the notes of a purchase the site raised, while it is open or closed
  async changeNotes(dto: ChangePurchaseNotesDto, siteId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesService.assertRaisedBySite(purchase, siteId);
    return this.purchasesService.changeNotes(purchase, dto.notes);
  }

  // Cancels an open purchase the site raised with a reason, while nothing of it is allocated to a supplier — so nothing
  // of it is on a purchase order either
  async cancel(dto: CancelPurchaseDto, siteId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesService.assertRaisedBySite(purchase, siteId);
    const hasAllocations = await this.purchasesRepository.hasAllocations(purchase.id);
    const siteBlockers = this.purchasesService.siteBlockersOf(purchase, siteId, hasAllocations);
    this.purchasesService.assertSiteMay(siteBlockers.cancel, 'Cannot Cancel Purchase');
    const blockers = await this.purchasingOrgPurchasesService.findBlockers(purchase);
    await this.purchasesService.cancel(purchase, dto.reason, blockers);
    this.logger.log(`site.purchases.cancel — ${purchase.purchaseNumber}`);
    return { success: true, message: `Purchase "${purchase.purchaseNumber}" cancelled.` };
  }

  // Returns one purchase the site sees: one it raised, or the purchasing organization's
  findById(id: string): Promise<PurchaseDto> {
    return this.purchasingOrgPurchasesService.findById(id);
  }

  // Returns one page of the purchases the site raised, or of the purchasing organizations' purchases holding items for
  // it, each counted over the site's own items
  findForTable(
    siteId: string,
    view: SitePurchaseView,
    state: TableState,
  ): Promise<{ result: PurchaseTableRowDto[]; count: number }> {
    return this.purchasesService.findForSiteTable(siteId, view, state);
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
    const hasAllocations = await this.purchasesRepository.hasAllocations(purchase.id);
    const blockers = this.purchasesService.siteBlockersOf(purchase, siteId, hasAllocations);
    return PurchaseActionsDto.from(this.purchasesService.siteAvailableActions(purchase, siteId, blockers), blockers);
  }
}
