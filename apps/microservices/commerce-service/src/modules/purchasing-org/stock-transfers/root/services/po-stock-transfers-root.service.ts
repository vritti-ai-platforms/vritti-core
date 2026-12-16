import type { StockTransferDto } from '@domain/stock-transfers/dto/entity/stock-transfer.dto';
import { StockTransferActionsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-actions.dto';
import type { StockTransferCountsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-counts.dto';
import type { StockTransferRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-row.dto';
import type { CancelStockTransferDto } from '@domain/stock-transfers/dto/request/cancel-stock-transfer.dto';
import type { RequestStockTransferDto } from '@domain/stock-transfers/dto/request/request-stock-transfer.dto';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { StockTransferReceiptsDomainService } from '@domain/stock-transfers/services/stock-transfer-receipts.service';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

export interface PurchasingOrgTransferContext {
  purchasingOrganizationId: string;
  purchasingGroupIds: string | undefined;
  userId: string;
}

@Injectable()
export class PoStockTransfersRootService {
  private readonly logger = new Logger(PoStockTransfersRootService.name);

  constructor(
    private readonly transfersService: StockTransfersDomainService,
    private readonly issuesService: StockTransferIssuesDomainService,
    private readonly receiptsService: StockTransferReceiptsDomainService,
  ) {}

  // Requests one of the purchasing organization's draft transfers from its supplying site, snapshotting the tax
  // registration each site has now
  async request(dto: RequestStockTransferDto, context: PurchasingOrgTransferContext): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    if (dto.supplyingSite.siteId !== transfer.supplyingSiteId || dto.receivingSite.siteId !== transfer.siteId) {
      throw new BadRequestException({ label: 'Wrong Sites', detail: "The sites given aren't this transfer's." });
    }
    await this.transfersService.request(
      transfer,
      {
        supplyingRegistrationId: dto.supplyingSite.registrationId,
        receivingRegistrationId: dto.receivingSite.registrationId,
        supplyingCurrencyCode: dto.supplyingSite.currencyCode,
        receivingCurrencyCode: dto.receivingSite.currencyCode,
      },
      context.userId,
      this.blockersOf(transfer, context),
    );
    this.logger.log(`po.stockTransfers.request — ${transfer.transferNumber}`);
    return { success: true, message: `Transfer "${transfer.transferNumber}" requested.` };
  }

  // Cancels one of the purchasing organization's transfers nothing of which is issued, with a reason; the purchase
  // allocations it carried are ready to put on a transfer again, as a cancelled PO line's are
  async cancel(dto: CancelStockTransferDto, context: PurchasingOrgTransferContext): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    await this.transfersService.cancel(transfer, dto.reason, context.userId, this.blockersOf(transfer, context));
    this.logger.log(`po.stockTransfers.cancel — ${transfer.transferNumber}`);
    return { success: true, message: `Transfer "${transfer.transferNumber}" cancelled.` };
  }

  // Returns one of the transfers the purchasing organization sees
  findById(id: string): Promise<StockTransferDto> {
    return this.transfersService.findById(id);
  }

  // Returns one page of the purchasing organization's transfers in the caller's purchasing groups
  findForTable(
    context: Omit<PurchasingOrgTransferContext, 'userId'>,
    state: TableState,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    return this.transfersService.findForPurchasingOrgTable(
      context.purchasingOrganizationId,
      context.purchasingGroupIds,
      state,
    );
  }

  // Returns how many items, issues and receipts a transfer has, for its tabs
  async findCounts(id: string): Promise<StockTransferCountsDto> {
    const transfer = await this.transfersService.findDetailOrThrow(id);
    const [issues, receipts] = await Promise.all([
      this.issuesService.countOfTransfer(id),
      this.receiptsService.countOfTransfer(id),
    ]);
    return this.transfersService.findCounts(transfer, issues, receipts);
  }

  // Returns what the purchasing organization may do with a transfer and why the rest is blocked
  async findActions(
    id: string,
    context: Omit<PurchasingOrgTransferContext, 'userId'>,
  ): Promise<StockTransferActionsDto> {
    const transfer = await this.transfersService.findDetailOrThrow(id);
    const blockers = this.blockersOf(transfer, context);
    return StockTransferActionsDto.from(this.transfersService.availableActions(blockers), blockers);
  }

  // What keeps each action from running for the caller in the purchasing organization
  private blockersOf(transfer: StockTransferRow, context: Omit<PurchasingOrgTransferContext, 'userId'>) {
    return this.transfersService.blockersForPurchasingOrg(
      transfer,
      context.purchasingOrganizationId,
      context.purchasingGroupIds,
    );
  }
}
