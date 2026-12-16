import { CancelStockTransferDto } from '@commerce/stock-transfers/dto/request/cancel-stock-transfer.dto';
import { StockTransferActionsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-actions-response.dto';
import { StockTransferCountsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-counts-response.dto';
import { StockTransferIssueTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-table-response.dto';
import { StockTransferItemTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-item-table-response.dto';
import { StockTransferReceiptTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-table-response.dto';
import { StockTransferResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-response.dto';
import { StockTransferTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const transferId = ApiParam({ name: 'id', description: 'Stock transfer ID' });

const notFound = ApiResponse({ status: 404, description: 'Stock transfer not found.' });

export function ApiRequest() {
  return applyDecorators(
    ApiOperation({
      summary: 'Request a stock transfer',
      description:
        "Sends one of the purchasing organization's draft transfers to its supplying site, taking both sites' tax registrations as they are now.",
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Stock transfer requested.', type: SuccessResponseDto }),
    ApiResponse({
      status: 409,
      description: "The transfer is not a draft, has no items, or is another purchasing organization's or group's.",
    }),
    notFound,
  );
}

export function ApiCancel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a stock transfer',
      description:
        "Cancels one of the purchasing organization's transfers nothing of which is issued yet, saving why; the purchase items its allocations came from go back to allocating where nothing else holds them.",
    }),
    transferId,
    ApiBody({ type: CancelStockTransferDto }),
    ApiResponse({ status: 200, description: 'Stock transfer cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'Something is issued, or the transfer changed meanwhile.' }),
    notFound,
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a stock transfer',
      description:
        'Returns a transfer to one of the purchasing organization’s sites: both sites with their tax registration numbers as taken on request, the supplier, the purchasing organization, notes, progress and timestamps.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Stock transfer retrieved.', type: StockTransferResponseDto }),
    notFound,
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List stock transfers',
      description:
        "Returns a page of the purchasing organization's transfers in the caller's purchasing groups, filtered by status, receiving site and supplier from the user's saved table state.",
    }),
    ApiResponse({ status: 200, description: 'Stock transfers retrieved.', type: StockTransferTableResponseDto }),
  );
}

export function ApiGetItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List a transfer’s items',
      description:
        'Returns a page of the items with how much of each is issued, in transit, received, written off, cancelled and left, in its stock unit.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Items retrieved.', type: StockTransferItemTableResponseDto }),
  );
}

export function ApiGetIssuesTable() {
  return applyDecorators(
    ApiOperation({ summary: 'List a transfer’s issues', description: 'Returns a page of the issues made against it.' }),
    transferId,
    ApiResponse({ status: 200, description: 'Issues retrieved.', type: StockTransferIssueTableResponseDto }),
  );
}

export function ApiGetReceiptsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List a transfer’s receipts',
      description: 'Returns a page of the receipts and write-offs posted against it.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Receipts retrieved.', type: StockTransferReceiptTableResponseDto }),
  );
}

export function ApiFindCounts() {
  return applyDecorators(
    ApiOperation({
      summary: 'Count a transfer’s items, issues and receipts',
      description: 'Returns how many rows each tab of the transfer page holds.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: StockTransferCountsResponseDto }),
    notFound,
  );
}

export function ApiFindActions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get what the purchasing organization can do with a transfer',
      description:
        'Returns the actions open to the purchasing organization now — it requests its drafts and cancels its transfers nothing of which is issued; the sites do the rest — and why each other one is blocked.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Actions retrieved.', type: StockTransferActionsResponseDto }),
    notFound,
  );
}
