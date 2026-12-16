import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { LocationsDomainService } from '@domain/locations/services/locations.service';
import {
  inTransitOfLine,
  StockTransferReceiptPlanLineDto,
} from '@domain/stock-transfers/dto/entity/stock-transfer-receipt-plan-line.dto';
import type { StockTransferReceiptRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-receipt-row.dto';
import type { CreateStockTransferReceiptDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-receipt.dto';
import type { CreateStockTransferWriteOffDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-write-off.dto';
import type { StockTransferIssueLineRow } from '@domain/stock-transfers/repositories/stock-transfer-issue-lines.repository';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { StockTransferReceiptsDomainService } from '@domain/stock-transfers/services/stock-transfer-receipts.service';
import { isIntercompany, StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { transferTracking } from '@domain/stock-transfers/transfer-tracking';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  type InventoryItemLedgerType,
  InventoryItemLedgerTypeValues,
  type NewStockTransferReceiptLine,
  SalesInvoiceSourceTypeValues,
  type StockTransferLossBearer,
  StockTransferLossBearerValues,
  StockTransferReceiptLineTypeValues,
} from '@/db/schema';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { creditsByItem, StockTransferCreditsService } from '../../credits/services/stock-transfer-credits.service';

// One issue line's part of a receipt or write-off, in the item's stock unit
type SettledPart = { line: StockTransferIssueLineRow; quantity: Decimal };

@Injectable()
export class StockTransferReceiptsService {
  private readonly logger = new Logger(StockTransferReceiptsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly transfersService: StockTransfersDomainService,
    private readonly issuesService: StockTransferIssuesDomainService,
    private readonly receiptsService: StockTransferReceiptsDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly locationsService: LocationsDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly creditsService: StockTransferCreditsService,
  ) {}

  // Receives stock in transit into the site's storage locations, keeping each quant's lot, supplier and unit cost (the
  // price paid, from another legal entity); part of what is on its way may be received, never more, the transfer
  // completes once nothing is left open, and another legal entity's invoice for it is released as it arrives
  async create(
    dto: CreateStockTransferReceiptDto,
    headers: NatsHeaders,
    currencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; receiptNumber: string }>> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(
      this.transfersService.blockersOf(transfer, headers.siteId).receive,
      'Cannot Receive',
    );
    const today = this.orderingService.todayAt(headers.siteTimezone);
    const receiptDate = dto.receiptDate ? dto.receiptDate : today;
    if (receiptDate > today) {
      throw new BadRequestException({
        label: 'Future Receipt Date',
        detail: `${receiptDate} is after today (${today}) at the site; enter the day the stock arrived.`,
        errors: [{ field: 'receiptDate', message: "Receipt date can't be in the future" }],
      });
    }
    for (const [index, line] of dto.lines.entries()) {
      await this.locationsService.assertStorageAtSite(line.locationId, `lines.${index}.locationId`);
    }

    const receipt = await this.database.runInTransaction(async () => {
      await this.issuesService.lockTransfer(transfer.id);
      const parts = this.partsOf(dto.lines, await this.issuesService.findInTransitLines(transfer.id));
      const created = await this.receiptsService.create(this.headerOf(transfer, headers, receiptDate));
      const lines: NewStockTransferReceiptLine[] = [];
      for (const [index, part] of parts.entries()) {
        const { locationId } = dto.lines[index];
        const tracking = transferTracking(part.line.tracking);
        await this.quantsService.adjustQuantScoped(part.line.transitQuantId, {
          tracking,
          delta: part.quantity.negated().toNumber(),
        });
        const { quant } = await this.quantsService.createQuantScoped({
          inventoryItemId: part.line.inventoryItemId,
          locationId,
          tracking,
          quantity: part.quantity.toNumber(),
          unitCost: part.line.unitPrice ?? part.line.unitCost,
          lotId: part.line.lotId,
          supplierId: part.line.supplierId,
          costCurrency: currencyCode,
          sourceType: CostSourceTypeValues.STOCK_TRANSFER,
          sourceId: created.id,
        });
        lines.push({
          receiptId: created.id,
          issueLineId: part.line.id,
          lineType: StockTransferReceiptLineTypeValues.RECEIVED,
          toLocationId: locationId,
          quantId: quant.id,
          stockQty: part.quantity.toNumber(),
        });
      }
      await this.receiptsService.addLines(lines);
      await this.syncIntercompanyHolds(parts, currencyCode);
      const notes = `Stock transfer ${transfer.transferNumber}, receipt ${created.receiptNumber}`;
      await this.writeLedger(transfer.id, parts, InventoryItemLedgerTypeValues.TRANSFER_OUT, -1, notes);
      await this.writeLedger(transfer.id, parts, InventoryItemLedgerTypeValues.TRANSFER_IN, 1, notes);
      await this.transfersService.settle(transfer.id, headers.userId);
      return created;
    });
    this.logger.log(`site.stockTransfers.receipts.create — ${receipt.receiptNumber} of ${transfer.transferNumber}`);
    return {
      success: true,
      message: `Receipt "${receipt.receiptNumber}" posted.`,
      data: { id: receipt.id, receiptNumber: receipt.receiptNumber },
    };
  }

  // Writes off stock in transit that won't arrive, with a reason: it leaves the transit location as an adjustment, the
  // transfer completes once nothing is left open, and another legal entity's invoice for it is released. Between two
  // legal entities the site says whose loss it is: the supplying one's credits what was lost on each issue's invoice
  // (and the site's copy follows), the site's own keeps the invoice as it stands
  async writeOff(
    dto: CreateStockTransferWriteOffDto,
    headers: NatsHeaders,
    currencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; receiptNumber: string }>> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(
      this.transfersService.blockersOf(transfer, headers.siteId).receive,
      'Cannot Write Off',
    );
    const lossBorneBy = this.lossBearerOf(transfer, dto.lossBorneBy);
    const receiptDate = this.orderingService.todayAt(headers.siteTimezone);

    const receipt = await this.database.runInTransaction(async () => {
      await this.issuesService.lockTransfer(transfer.id);
      const parts = this.partsOf(dto.lines, await this.issuesService.findInTransitLines(transfer.id));
      const created = await this.receiptsService.create(this.headerOf(transfer, headers, receiptDate));
      for (const part of parts) {
        await this.quantsService.adjustQuantScoped(part.line.transitQuantId, {
          tracking: transferTracking(part.line.tracking),
          delta: part.quantity.negated().toNumber(),
        });
      }
      await this.receiptsService.addLines(
        parts.map((part) => ({
          receiptId: created.id,
          issueLineId: part.line.id,
          lineType: StockTransferReceiptLineTypeValues.WRITTEN_OFF,
          stockQty: part.quantity.toNumber(),
          reason: dto.reason,
          lossBorneBy,
        })),
      );
      await this.syncIntercompanyHolds(parts, currencyCode);
      const notes = `Stock transfer ${transfer.transferNumber} written off (${created.receiptNumber}): ${dto.reason}`;
      await this.writeLedger(transfer.id, parts, InventoryItemLedgerTypeValues.ADJUSTMENT, -1, notes);
      await this.transfersService.settle(transfer.id, headers.userId);
      if (lossBorneBy === StockTransferLossBearerValues.SUPPLYING) {
        await this.creditSupplyingLoss(transfer, parts, created.id, {
          creditDate: receiptDate,
          fiscalYearStartMonth: dto.supplyingSite.fiscalYearStartMonth,
          currencyCode,
          headers,
        });
      }
      return created;
    });
    this.logger.log(`site.stockTransfers.receipts.writeOff — ${receipt.receiptNumber} of ${transfer.transferNumber}`);
    return {
      success: true,
      message: `Written off on "${receipt.receiptNumber}".`,
      data: { id: receipt.id, receiptNumber: receipt.receiptNumber },
    };
  }

  // Returns one page of a transfer's receipts and write-offs
  findForTable(
    transferId: string,
    state: TableState,
  ): Promise<{ result: StockTransferReceiptRowDto[]; count: number }> {
    return this.receiptsService.findForTable(transferId, state);
  }

  // Returns every issue line of the transfer still on its way, with how much of it is
  async findPlan(transferId: string, siteId: string): Promise<StockTransferReceiptPlanLineDto[]> {
    const transfer = await this.transfersService.findDetailOrThrow(transferId);
    this.transfersService.assertMay(this.transfersService.blockersOf(transfer, siteId).receive, 'Cannot Receive');
    const lines = await this.issuesService.findInTransitLines(transfer.id);
    return lines.map(StockTransferReceiptPlanLineDto.from);
  }

  // Checks each line against what of its issue line is still on its way, the same issue line taking from one total, and
  // whole units for a whole-only stock unit
  private partsOf(
    lines: { issueLineId: string; stockQty: number }[],
    inTransit: StockTransferIssueLineRow[],
  ): SettledPart[] {
    const leftOf = new Map(inTransit.map((line) => [line.id, inTransitOfLine(line)]));
    return lines.map((input, index) => {
      const field = `lines.${index}`;
      const line = inTransit.find((candidate) => candidate.id === input.issueLineId);
      const left = leftOf.get(input.issueLineId);
      if (!line || left === undefined) {
        throw new BadRequestException({
          label: 'Not in Transit',
          detail: 'Nothing of this issue line is on its way any more.',
          errors: [{ field: `${field}.issueLineId`, message: 'Not in transit' }],
        });
      }
      const quantity = new Decimal(input.stockQty);
      if (!line.stockUomAllowDecimal && !quantity.isInteger()) {
        throw new BadRequestException({
          label: 'Whole Units Only',
          detail: `"${line.itemName}" is stocked in whole ${line.stockUomSymbol}.`,
          errors: [{ field: `${field}.stockQty`, message: 'Must be a whole number' }],
        });
      }
      if (quantity.greaterThan(left)) {
        throw new BadRequestException({
          label: 'More Than in Transit',
          detail: `Only ${left.toString()} ${line.stockUomSymbol} of "${line.itemName}" from ${line.issueNumber} is on its way.`,
          errors: [{ field: `${field}.stockQty`, message: `At most ${left.toString()}` }],
        });
      }
      leftOf.set(input.issueLineId, left.minus(quantity));
      return { line, quantity };
    });
  }

  // Whose loss a write-off is: asked between two legal entities, never within one
  private lossBearerOf(
    transfer: StockTransferRow,
    lossBorneBy: StockTransferLossBearer | undefined,
  ): StockTransferLossBearer | null {
    if (!isIntercompany(transfer)) {
      if (lossBorneBy === undefined) return null;
      throw new BadRequestException({
        label: 'Loss Within One Company',
        detail: 'Both sites belong to one company, so the loss is simply its own; leave out whose loss it is.',
        errors: [{ field: 'lossBorneBy', message: 'Not asked within one company' }],
      });
    }
    if (lossBorneBy !== undefined) return lossBorneBy;
    throw new BadRequestException({
      label: 'Whose Loss',
      detail: 'This stock came from another of our companies; say whether the loss is theirs or ours.',
      errors: [{ field: 'lossBorneBy', message: 'Choose whose loss it is' }],
    });
  }

  // Credits what was lost on each issue's invoice at the prices it was invoiced at; runs at the supplying site and the
  // receiving one's copy, then returns to the site
  private async creditSupplyingLoss(
    transfer: StockTransferRow,
    parts: SettledPart[],
    receiptId: string,
    context: { creditDate: string; fiscalYearStartMonth: number; currencyCode: string; headers: NatsHeaders },
  ): Promise<void> {
    for (const issueId of new Set(parts.map((part) => part.line.issueId))) {
      const issue = await this.issuesService.findDetailOrThrow(issueId);
      if (!issue.salesInvoiceId) continue;
      await this.creditsService.credit({
        transfer,
        salesInvoiceId: issue.salesInvoiceId,
        items: creditsByItem(
          parts
            .filter((part) => part.line.issueId === issueId)
            .map((part) => ({
              stockTransferItemId: part.line.stockTransferItemId,
              unitPrice: part.line.unitPrice,
              unitCost: part.line.unitCost,
              quantity: part.quantity,
            })),
        ),
        source: { type: SalesInvoiceSourceTypeValues.STOCK_TRANSFER_RECEIPT, id: receiptId },
        creditDate: context.creditDate,
        fiscalYearStartMonth: context.fiscalYearStartMonth,
        receivingCurrencyCode: context.currencyCode,
        userId: context.headers.userId,
      });
    }
    await this.issuesService.enterSite(context.headers.siteId, context.headers.legalEntityId);
  }

  // The receipt's header at the receiving site
  private headerOf(transfer: StockTransferRow, headers: NatsHeaders, receiptDate: string) {
    return {
      siteId: headers.siteId,
      legalEntityId: headers.legalEntityId,
      stockTransferId: transfer.id,
      supplyingSiteId: transfer.supplyingSiteId,
      receiptDate,
      postedBy: headers.userId,
    };
  }

  // Recomputes the holds on the invoices another legal entity raised for the issues the stock came on, which wait for
  // what they bill to be received or written off
  private async syncIntercompanyHolds(
    parts: { line: { issueId: string; unitPrice: bigint | null } }[],
    currencyCode: string,
  ): Promise<void> {
    const issueIds = [
      ...new Set(parts.filter((part) => part.line.unitPrice !== null).map((part) => part.line.issueId)),
    ];
    if (issueIds.length === 0) return;
    for (const billingId of await this.supplierBillingService.findIntercompanyIdsForIssues(issueIds)) {
      await this.supplierBillingHoldsService.sync(billingId, currencyCode);
    }
  }

  // Writes one ledger entry per item of the parts at the receiving site
  private async writeLedger(
    transferId: string,
    parts: SettledPart[],
    type: InventoryItemLedgerType,
    sign: 1 | -1,
    notes: string,
  ): Promise<void> {
    const totals = new Map<string, Decimal>();
    for (const part of parts) {
      const total = totals.get(part.line.inventoryItemId);
      totals.set(part.line.inventoryItemId, total ? total.plus(part.quantity) : part.quantity);
    }
    for (const [inventoryItemId, total] of totals) {
      await this.ledgerService.createEntry({
        inventoryItemId,
        type,
        quantity: total.times(sign).toNumber(),
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: transferId,
        notes,
      });
    }
  }
}
