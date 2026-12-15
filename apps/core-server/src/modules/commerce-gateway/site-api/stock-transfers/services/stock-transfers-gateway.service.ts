import {
  STOCK_TRANSFER_TABLE_SLUGS,
  type StockTransferView,
} from '@commerce/stock-transfers/constants/stock-transfer.constants';
import type { AddStockTransferItemDto } from '@commerce/stock-transfers/dto/request/add-stock-transfer-item.dto';
import type { CancelStockTransferDto } from '@commerce/stock-transfers/dto/request/cancel-stock-transfer.dto';
import type { ChangeStockTransferNotesDto } from '@commerce/stock-transfers/dto/request/change-stock-transfer-notes.dto';
import type { CreateStockTransferDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer.dto';
import type { CreateStockTransferIssueDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import type { CreateStockTransferReceiptDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-receipt.dto';
import type { CreateStockTransferWriteOffDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-write-off.dto';
import type { UpdateStockTransferItemDto } from '@commerce/stock-transfers/dto/request/update-stock-transfer-item.dto';
import type {
  CreatedStockTransferIssueResponseDto,
  CreatedStockTransferItemResponseDto,
  CreatedStockTransferReceiptResponseDto,
  CreatedStockTransferResponseDto,
} from '@commerce/stock-transfers/dto/response/created-stock-transfer-response.dto';
import type { StockTransferActionsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-actions-response.dto';
import type { StockTransferCountsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-counts-response.dto';
import type { StockTransferIssuePlanResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-plan-response.dto';
import type { StockTransferIssueResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-response.dto';
import type {
  StockTransferIssueRowResponseDto,
  StockTransferIssueTableResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-issue-table-response.dto';
import type {
  StockTransferItemRowResponseDto,
  StockTransferItemTableResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-item-table-response.dto';
import type { StockTransferReceiptPlanLineResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-plan-line-response.dto';
import type {
  StockTransferReceiptRowResponseDto,
  StockTransferReceiptTableResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-table-response.dto';
import type { StockTransferResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-response.dto';
import type {
  StockTransferTableResponseDto,
  StockTransferTableRowResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-table-response.dto';
import {
  type StockTransferChallanPdf,
  StockTransferChallanService,
} from '@commerce/stock-transfers/services/stock-transfer-challan.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { type SiteTaxContext, SiteTaxContextService } from '@/owner-names/site-tax-context.service';

type Registration = { id: string; registrationNumber: string } | null;

// A transfer as commerce returns it: both sites, the supplier and purchasing organization by id
type CommerceTransfer = Omit<
  StockTransferResponseDto,
  'supplier' | 'supplyingSite' | 'receivingSite' | 'purchasingOrganization'
> & {
  siteId: string;
  supplyingSiteId: string;
  purchasingOrganizationId: string;
  supplier: { id: string; name: string; code: string };
  supplyingRegistration: Registration;
  receivingRegistration: Registration;
};

type CommerceTransferRow = Omit<StockTransferTableRowResponseDto, 'supplyingSite' | 'receivingSite'> & {
  supplyingSiteId: string;
  receivingSiteId: string;
};

type CommerceIssue = Omit<StockTransferIssueResponseDto, 'supplyingSite' | 'receivingSite'> & {
  siteId: string;
  receivingSiteId: string;
  legalEntityId: string;
};

type CommerceTable<T> = { result: T[]; count: number };

@Injectable()
export class StockTransfersGatewayService {
  private readonly logger = new Logger(StockTransfersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly siteTaxContext: SiteTaxContextService,
    private readonly challan: StockTransferChallanService,
  ) {}

  // Raises a draft transfer at the site from one of its legal entity's other sites
  create(dto: CreateStockTransferDto): Promise<CreateResponseDto<CreatedStockTransferResponseDto>> {
    this.logger.log(`site.stockTransfers.create — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'site.stockTransfers.create', dto);
  }

  // Adds an item to a draft transfer
  addItem(id: string, dto: AddStockTransferItemDto): Promise<CreateResponseDto<CreatedStockTransferItemResponseDto>> {
    this.logger.log(`site.stockTransfers.items.add — id: ${id}, item: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'site.stockTransfers.items.add', { id, ...dto });
  }

  // Issues stock against a transfer the site supplies, with both sites' tax context
  async createIssue(
    id: string,
    dto: CreateStockTransferIssueDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedStockTransferIssueResponseDto>> {
    this.logger.log(`site.stockTransfers.issues.create — id: ${id}, lines: ${dto.lines.length}`);
    const { supplyingSite, receivingSite } = await this.taxContextsOf(id, orgId);
    return this.nats.send('commerce', 'site.stockTransfers.issues.create', {
      id,
      ...dto,
      supplyingSite,
      receivingSite,
    });
  }

  // Receives stock in transit into the site's storage locations
  createReceipt(
    id: string,
    dto: CreateStockTransferReceiptDto,
  ): Promise<CreateResponseDto<CreatedStockTransferReceiptResponseDto>> {
    this.logger.log(`site.stockTransfers.receipts.create — id: ${id}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.stockTransfers.receipts.create', { id, ...dto });
  }

  // Writes off stock in transit that won't arrive
  createWriteOff(
    id: string,
    dto: CreateStockTransferWriteOffDto,
  ): Promise<CreateResponseDto<CreatedStockTransferReceiptResponseDto>> {
    this.logger.log(`site.stockTransfers.receipts.writeOff — id: ${id}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.stockTransfers.receipts.writeOff', { id, ...dto });
  }

  // Changes a draft transfer item's unit, quantity or needed-by date
  updateItem(id: string, itemId: string, dto: UpdateStockTransferItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.items.update — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.stockTransfers.items.update', { id, itemId, ...dto });
  }

  // Changes a transfer's notes
  changeNotes(id: string, dto: ChangeStockTransferNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.changeNotes — id: ${id}`);
    return this.nats.send('commerce', 'site.stockTransfers.changeNotes', { id, ...dto });
  }

  // Sends a draft transfer to its supplying site, with both sites' tax context
  async request(id: string, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.request — id: ${id}`);
    const { supplyingSite, receivingSite } = await this.taxContextsOf(id, orgId);
    return this.nats.send('commerce', 'site.stockTransfers.request', { id, supplyingSite, receivingSite });
  }

  // Cancels a whole transfer nothing of which is issued
  cancel(id: string, dto: CancelStockTransferDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.cancel — id: ${id}`);
    return this.nats.send('commerce', 'site.stockTransfers.cancel', { id, ...dto });
  }

  // Cancels what is left to issue of a requested transfer's item
  cancelItem(id: string, itemId: string, dto: CancelStockTransferDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.items.cancel — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.stockTransfers.items.cancel', { id, itemId, ...dto });
  }

  // Returns one transfer with both sites, their GSTINs, the supplier and the purchasing organization named
  async findById(id: string, orgId: string): Promise<StockTransferResponseDto> {
    this.logger.log(`site.stockTransfers.findById — id: ${id}`);
    const transfer = await this.findTransfer(id);
    const [[named], purchasingOrganization] = await Promise.all([
      this.withSites(orgId, [{ ...transfer, receivingSiteId: transfer.siteId }]),
      this.ownerNames.requirePurchasingOrgRef(orgId, transfer.purchasingOrganizationId),
    ]);
    return {
      id: named.id,
      transferNumber: named.transferNumber,
      status: named.status,
      supplier: { id: named.supplier.id, name: named.supplier.name },
      supplyingSite: { ...named.supplyingSite, gstin: transfer.supplyingRegistration?.registrationNumber ?? null },
      receivingSite: { ...named.receivingSite, gstin: transfer.receivingRegistration?.registrationNumber ?? null },
      purchasingOrganization,
      notes: named.notes,
      cancelReason: named.cancelReason,
      itemCount: named.itemCount,
      progress: named.progress,
      requestedAt: named.requestedAt,
      completedAt: named.completedAt,
      cancelledAt: named.cancelledAt,
      createdAt: named.createdAt,
      updatedAt: named.updatedAt,
    };
  }

  // Returns one issue with its lines and both sites named
  async findIssueById(issueId: string, orgId: string): Promise<StockTransferIssueResponseDto> {
    this.logger.log(`site.stockTransfers.issues.findById — issue: ${issueId}`);
    return this.nameIssue(orgId, await this.findIssue(issueId));
  }

  // Returns one page of the transfers to the site, or of those it supplies, with both sites named
  async findForTable(view: StockTransferView, userId: string, orgId: string): Promise<StockTransferTableResponseDto> {
    this.logger.log(`site.stockTransfers.table — view: ${view}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      STOCK_TRANSFER_TABLE_SLUGS.transfers,
    );
    const { result, count } = await this.nats.send<CommerceTable<CommerceTransferRow>>(
      'commerce',
      'site.stockTransfers.table',
      { view, ...state },
    );
    const named = await this.withSites(orgId, result);
    return {
      result: named.map((row) => ({
        id: row.id,
        transferNumber: row.transferNumber,
        status: row.status,
        supplier: row.supplier,
        supplyingSite: row.supplyingSite,
        receivingSite: row.receivingSite,
        itemCount: row.itemCount,
        requestedAt: row.requestedAt,
        progress: row.progress,
        createdAt: row.createdAt,
      })),
      count,
      state,
      activeViewId,
    };
  }

  // Returns one page of a transfer's items with how far each has got
  async findItemsTable(id: string, userId: string): Promise<StockTransferItemTableResponseDto> {
    this.logger.log(`site.stockTransfers.items.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      STOCK_TRANSFER_TABLE_SLUGS.items,
    );
    const { result, count } = await this.nats.send<CommerceTable<StockTransferItemRowResponseDto>>(
      'commerce',
      'site.stockTransfers.items.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns one page of a transfer's issues
  async findIssuesTable(id: string, userId: string): Promise<StockTransferIssueTableResponseDto> {
    this.logger.log(`site.stockTransfers.issues.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      STOCK_TRANSFER_TABLE_SLUGS.issues,
    );
    const { result, count } = await this.nats.send<CommerceTable<StockTransferIssueRowResponseDto>>(
      'commerce',
      'site.stockTransfers.issues.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns one page of a transfer's receipts and write-offs
  async findReceiptsTable(id: string, userId: string): Promise<StockTransferReceiptTableResponseDto> {
    this.logger.log(`site.stockTransfers.receipts.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      STOCK_TRANSFER_TABLE_SLUGS.receipts,
    );
    const { result, count } = await this.nats.send<CommerceTable<StockTransferReceiptRowResponseDto>>(
      'commerce',
      'site.stockTransfers.receipts.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns how many items, issues and receipts a transfer has, for its tabs
  findCounts(id: string): Promise<StockTransferCountsResponseDto> {
    this.logger.log(`site.stockTransfers.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.stockTransfers.findCounts', { id });
  }

  // Returns what the site may do with a transfer and why the rest is blocked
  findActions(id: string): Promise<StockTransferActionsResponseDto> {
    this.logger.log(`site.stockTransfers.findActions — id: ${id}`);
    return this.nats.send('commerce', 'site.stockTransfers.findActions', { id });
  }

  // Proposes how the supplying site issues what is left of each item, earliest expiry first
  async findIssuePlan(id: string, orgId: string): Promise<StockTransferIssuePlanResponseDto> {
    this.logger.log(`site.stockTransfers.issues.findPlan — id: ${id}`);
    const { supplyingSite } = await this.taxContextsOf(id, orgId);
    return this.nats.send('commerce', 'site.stockTransfers.issues.findPlan', { id, supplyingSite });
  }

  // Returns every issue line still on its way to the site
  findReceiptPlan(id: string): Promise<StockTransferReceiptPlanLineResponseDto[]> {
    this.logger.log(`site.stockTransfers.receipts.findPlan — id: ${id}`);
    return this.nats.send('commerce', 'site.stockTransfers.receipts.findPlan', { id });
  }

  // Renders a challan issue as its delivery challan PDF, headed by the legal entity both sites belong to
  async downloadChallanPdf(issueId: string, orgId: string): Promise<StockTransferChallanPdf> {
    this.logger.log(`site.stockTransfers.issues.downloadChallanPdf — issue: ${issueId}`);
    const commerceIssue = await this.findIssue(issueId);
    const [issue, transfer, [{ legalEntityName }]] = await Promise.all([
      this.nameIssue(orgId, commerceIssue),
      this.findTransfer(commerceIssue.transfer.id),
      this.ownerNames.withLegalEntityNames(orgId, [{ legalEntityId: commerceIssue.legalEntityId }]),
    ]);
    return this.challan.renderPdf(issue, {
      legalEntityName,
      gstin: transfer.supplyingRegistration?.registrationNumber ?? null,
    });
  }

  // Deletes a draft transfer
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.delete — id: ${id}`);
    return this.nats.send('commerce', 'site.stockTransfers.delete', { id });
  }

  // Removes an item from a draft transfer
  deleteItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.items.delete — id: ${id}, item: ${itemId}`);
    return this.nats.send('commerce', 'site.stockTransfers.items.delete', { id, itemId });
  }

  // Reads a transfer as commerce holds it
  private findTransfer(id: string): Promise<CommerceTransfer> {
    return this.nats.send<CommerceTransfer>('commerce', 'site.stockTransfers.findById', { id });
  }

  // Reads an issue as commerce holds it
  private findIssue(issueId: string): Promise<CommerceIssue> {
    return this.nats.send<CommerceIssue>('commerce', 'site.stockTransfers.issues.findById', { issueId });
  }

  // Names an issue's two sites, leaving out the ids commerce keeps
  private async nameIssue(orgId: string, issue: CommerceIssue): Promise<StockTransferIssueResponseDto> {
    const [named] = await this.withSites(orgId, [{ ...issue, supplyingSiteId: issue.siteId }]);
    return {
      id: named.id,
      issueNumber: named.issueNumber,
      transfer: named.transfer,
      supplyingSite: named.supplyingSite,
      receivingSite: named.receivingSite,
      issueDate: named.issueDate,
      documentType: named.documentType,
      valueAtCost: named.valueAtCost,
      eWayBill: named.eWayBill,
      salesInvoice: named.salesInvoice,
      senderAddress: named.senderAddress,
      receiverAddress: named.receiverAddress,
      postedAt: named.postedAt,
      createdAt: named.createdAt,
      lines: named.lines,
    };
  }

  // Reads the tax context of a transfer's supplying and receiving sites
  private async taxContextsOf(
    id: string,
    orgId: string,
  ): Promise<{ supplyingSite: SiteTaxContext; receivingSite: SiteTaxContext }> {
    const transfer = await this.findTransfer(id);
    const contexts = await this.siteTaxContext.require(orgId, [transfer.supplyingSiteId, transfer.siteId]);
    return {
      supplyingSite: this.contextOf(contexts, transfer.supplyingSiteId),
      receivingSite: this.contextOf(contexts, transfer.siteId),
    };
  }

  // Picks one site's context out of those read
  private contextOf(contexts: Map<string, SiteTaxContext>, siteId: string): SiteTaxContext {
    const context = contexts.get(siteId);
    if (!context) throw new Error(`Tax context of site ${siteId} was not read.`);
    return context;
  }

  // Adds each row's supplying and receiving sites with their id, name and code
  private async withSites<T extends { supplyingSiteId: string; receivingSiteId: string }>(orgId: string, rows: T[]) {
    const withSupplying = await this.ownerNames.withSiteRefs(orgId, rows, 'supplyingSiteId', 'supplyingSite');
    return this.ownerNames.withSiteRefs(orgId, withSupplying, 'receivingSiteId', 'receivingSite');
  }
}
