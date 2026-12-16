import type { StockTransferDto } from '@domain/stock-transfers/dto/entity/stock-transfer.dto';
import { StockTransferActionsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-actions.dto';
import type { StockTransferCountsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-counts.dto';
import type { StockTransferRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-row.dto';
import type { CancelStockTransferDto } from '@domain/stock-transfers/dto/request/cancel-stock-transfer.dto';
import type { ChangeStockTransferNotesDto } from '@domain/stock-transfers/dto/request/change-stock-transfer-notes.dto';
import type { CreateStockTransferDto } from '@domain/stock-transfers/dto/request/create-stock-transfer.dto';
import type { RequestStockTransferDto } from '@domain/stock-transfers/dto/request/request-stock-transfer.dto';
import type { StockTransferView } from '@domain/stock-transfers/dto/request/stock-transfers-table-query.dto';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { StockTransferReceiptsDomainService } from '@domain/stock-transfers/services/stock-transfer-receipts.service';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';

@Injectable()
export class StockTransfersRootService {
  private readonly logger = new Logger(StockTransfersRootService.name);

  constructor(
    private readonly transfersService: StockTransfersDomainService,
    private readonly issuesService: StockTransferIssuesDomainService,
    private readonly receiptsService: StockTransferReceiptsDomainService,
    private readonly suppliersService: SuppliersDomainService,
  ) {}

  // Raises a draft transfer at the site from another site of ours, through an internal supplier enrolled for stock
  // transfers in a purchasing organization serving the site — and, from another legal entity, enrolled in the site's
  async create(
    dto: CreateStockTransferDto,
    headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; transferNumber: string }>> {
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    const internal = await this.suppliersService.findInternal(dto.supplierId);
    if (!internal) {
      throw new BadRequestException({
        label: 'Not One of Our Sites',
        detail: 'Stock is transferred only from a supplier that is one of our sites.',
        errors: [{ field: 'supplierId', message: 'Not one of our sites' }],
      });
    }
    if (internal.siteId === headers.siteId) {
      throw new BadRequestException({
        label: "A Site Doesn't Supply Itself",
        detail: 'This supplier is this site; pick another site of ours.',
        errors: [{ field: 'supplierId', message: 'This site itself' }],
      });
    }
    if (internal.legalEntityId !== headers.legalEntityId) {
      await this.suppliersService.assertSuppliesLegalEntity(internal, headers.legalEntityId, 'supplierId');
    }
    await this.transfersService.assertEnrolledForTransfers(dto.supplierId, dto.purchasingOrganizationId);
    const transfer = await this.transfersService.create({
      siteId: headers.siteId,
      legalEntityId: headers.legalEntityId,
      supplierId: dto.supplierId,
      supplyingSiteId: internal.siteId,
      supplyingLegalEntityId: internal.legalEntityId,
      purchasingOrganizationId: dto.purchasingOrganizationId,
      purchasingGroupId: null,
      notes: dto.notes,
    });
    this.logger.log(`site.stockTransfers.create — ${transfer.transferNumber}, site: ${headers.siteId}`);
    return {
      success: true,
      message: `Transfer "${transfer.transferNumber}" created.`,
      data: { id: transfer.id, transferNumber: transfer.transferNumber },
    };
  }

  // Changes a draft transfer's notes
  async changeNotes(dto: ChangeStockTransferNotesDto, siteId: string): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    await this.transfersService.changeNotes(transfer, dto.notes, this.transfersService.blockersOf(transfer, siteId));
    return { success: true, message: `Transfer "${transfer.transferNumber}" updated.` };
  }

  // Requests a draft transfer from its supplying site, snapshotting the tax registration each site has now
  async request(dto: RequestStockTransferDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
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
      headers.userId,
      this.transfersService.blockersOf(transfer, headers.siteId),
    );
    return { success: true, message: `Transfer "${transfer.transferNumber}" requested.` };
  }

  // Cancels a whole transfer nothing of which is issued, with a reason
  async cancel(dto: CancelStockTransferDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    await this.transfersService.cancel(
      transfer,
      dto.reason,
      headers.userId,
      this.transfersService.blockersOf(transfer, headers.siteId),
    );
    return { success: true, message: `Transfer "${transfer.transferNumber}" cancelled.` };
  }

  // Returns one transfer either of its sites sees
  findById(id: string): Promise<StockTransferDto> {
    return this.transfersService.findById(id);
  }

  // Returns one page of the transfers to the site, or of those it supplies
  findForTable(
    siteId: string,
    view: StockTransferView,
    state: TableState,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    return this.transfersService.findForTable(siteId, view, state);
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

  // Returns what the site may do with a transfer and why the rest is blocked
  async findActions(id: string, siteId: string): Promise<StockTransferActionsDto> {
    const transfer = await this.transfersService.findDetailOrThrow(id);
    const blockers = this.transfersService.blockersOf(transfer, siteId);
    return StockTransferActionsDto.from(this.transfersService.availableActions(blockers), blockers);
  }

  // Deletes a draft transfer
  async delete(id: string, siteId: string): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(id);
    return this.transfersService.delete(transfer, this.transfersService.blockersOf(transfer, siteId));
  }
}
