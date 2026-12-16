import { PO_STOCK_TRANSFER_TABLE_SLUGS } from '@commerce/stock-transfers/constants/stock-transfer.constants';
import type { CancelStockTransferDto } from '@commerce/stock-transfers/dto/request/cancel-stock-transfer.dto';
import type { StockTransferActionsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-actions-response.dto';
import type { StockTransferCountsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-counts-response.dto';
import type {
  StockTransferIssueRowResponseDto,
  StockTransferIssueTableResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-issue-table-response.dto';
import type {
  StockTransferItemRowResponseDto,
  StockTransferItemTableResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-item-table-response.dto';
import type {
  StockTransferReceiptRowResponseDto,
  StockTransferReceiptTableResponseDto,
} from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-table-response.dto';
import type { StockTransferResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-response.dto';
import type { StockTransferTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-table-response.dto';
import {
  type CommerceTransfer,
  type CommerceTransferRow,
  StockTransferNamesService,
} from '@commerce/stock-transfers/services/stock-transfer-names.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

type CommerceTable<T> = { result: T[]; count: number };

@Injectable()
export class PoStockTransfersGatewayService {
  private readonly logger = new Logger(PoStockTransfersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly names: StockTransferNamesService,
  ) {}

  // Sends one of the purchasing organization's draft transfers to its supplying site, with both sites' tax context
  async request(id: string, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.stockTransfers.request — id: ${id}`);
    const { supplyingSite, receivingSite } = await this.names.findTaxContexts(orgId, await this.findTransfer(id));
    return this.nats.send('commerce', 'po.stockTransfers.request', { id, supplyingSite, receivingSite });
  }

  // Cancels one of the purchasing organization's transfers nothing of which is issued
  cancel(id: string, dto: CancelStockTransferDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.stockTransfers.cancel — id: ${id}`);
    return this.nats.send('commerce', 'po.stockTransfers.cancel', { id, ...dto });
  }

  // Returns one transfer with both sites, their tax registration numbers, the supplier and the purchasing organization named
  async findById(id: string, orgId: string): Promise<StockTransferResponseDto> {
    this.logger.log(`po.stockTransfers.findById — id: ${id}`);
    return this.names.nameTransfer(orgId, await this.findTransfer(id));
  }

  // Returns one page of the purchasing organization's transfers with both sites named
  async findForTable(userId: string, orgId: string): Promise<StockTransferTableResponseDto> {
    this.logger.log('po.stockTransfers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      PO_STOCK_TRANSFER_TABLE_SLUGS.transfers,
    );
    const { result, count } = await this.nats.send<CommerceTable<CommerceTransferRow>>(
      'commerce',
      'po.stockTransfers.table',
      state,
    );
    return { result: await this.names.nameRows(orgId, result), count, state, activeViewId };
  }

  // Returns one page of a transfer's items with how far each has got
  async findItemsTable(id: string, userId: string): Promise<StockTransferItemTableResponseDto> {
    this.logger.log(`po.stockTransfers.items.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      PO_STOCK_TRANSFER_TABLE_SLUGS.items,
    );
    const { result, count } = await this.nats.send<CommerceTable<StockTransferItemRowResponseDto>>(
      'commerce',
      'po.stockTransfers.items.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns one page of a transfer's issues
  async findIssuesTable(id: string, userId: string): Promise<StockTransferIssueTableResponseDto> {
    this.logger.log(`po.stockTransfers.issues.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      PO_STOCK_TRANSFER_TABLE_SLUGS.issues,
    );
    const { result, count } = await this.nats.send<CommerceTable<StockTransferIssueRowResponseDto>>(
      'commerce',
      'po.stockTransfers.issues.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns one page of a transfer's receipts and write-offs
  async findReceiptsTable(id: string, userId: string): Promise<StockTransferReceiptTableResponseDto> {
    this.logger.log(`po.stockTransfers.receipts.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      PO_STOCK_TRANSFER_TABLE_SLUGS.receipts,
    );
    const { result, count } = await this.nats.send<CommerceTable<StockTransferReceiptRowResponseDto>>(
      'commerce',
      'po.stockTransfers.receipts.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns how many items, issues and receipts a transfer has, for its tabs
  findCounts(id: string): Promise<StockTransferCountsResponseDto> {
    this.logger.log(`po.stockTransfers.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'po.stockTransfers.findCounts', { id });
  }

  // Returns what the purchasing organization may do with a transfer and why the rest is blocked
  findActions(id: string): Promise<StockTransferActionsResponseDto> {
    this.logger.log(`po.stockTransfers.findActions — id: ${id}`);
    return this.nats.send('commerce', 'po.stockTransfers.findActions', { id });
  }

  // Reads a transfer as commerce holds it
  private findTransfer(id: string): Promise<CommerceTransfer> {
    return this.nats.send<CommerceTransfer>('commerce', 'po.stockTransfers.findById', { id });
  }
}
