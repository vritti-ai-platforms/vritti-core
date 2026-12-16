import { AddStockTransferItemDto } from '@commerce/stock-transfers/dto/request/add-stock-transfer-item.dto';
import { CancelStockTransferDto } from '@commerce/stock-transfers/dto/request/cancel-stock-transfer.dto';
import { ChangeStockTransferNotesDto } from '@commerce/stock-transfers/dto/request/change-stock-transfer-notes.dto';
import { CreateStockTransferDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer.dto';
import { CreateStockTransferIssueDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import { CreateStockTransferReceiptDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-receipt.dto';
import { CreateStockTransferWriteOffDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-write-off.dto';
import { ReverseStockTransferIssueDto } from '@commerce/stock-transfers/dto/request/reverse-stock-transfer-issue.dto';
import { StockTransfersTableQueryDto } from '@commerce/stock-transfers/dto/request/stock-transfers-table-query.dto';
import { UpdateStockTransferItemDto } from '@commerce/stock-transfers/dto/request/update-stock-transfer-item.dto';
import {
  CreatedStockTransferIssueResponseDto,
  CreatedStockTransferItemResponseDto,
  CreatedStockTransferReceiptResponseDto,
  CreatedStockTransferResponseDto,
} from '@commerce/stock-transfers/dto/response/created-stock-transfer-response.dto';
import { StockTransferActionsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-actions-response.dto';
import { StockTransferCountsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-counts-response.dto';
import { StockTransferIssuePlanResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-plan-response.dto';
import { StockTransferIssueResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-response.dto';
import { StockTransferIssueTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-table-response.dto';
import { StockTransferItemTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-item-table-response.dto';
import { StockTransferReceiptPlanLineResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-plan-line-response.dto';
import { StockTransferReceiptTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-table-response.dto';
import { StockTransferResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-response.dto';
import { StockTransferTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const transferId = ApiParam({ name: 'id', description: 'Stock transfer ID' });
const itemId = ApiParam({ name: 'itemId', description: 'Transfer item ID' });
const issueId = ApiParam({ name: 'issueId', description: 'Issue ID' });
const notFound = ApiResponse({ status: 404, description: 'Stock transfer not found.' });

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Raise a stock transfer',
      description:
        'Raises a draft transfer at the site from an internal supplier — another site of the same legal entity — enrolled in a purchasing organization serving the site. One draft per supplier and purchasing organization at a time.',
    }),
    ApiBody({ type: CreateStockTransferDto }),
    ApiResponse({ status: 201, description: 'Stock transfer raised.', type: CreatedStockTransferResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The supplier is not one of our sites, is the site itself or of another legal entity, or is not enrolled in the purchasing organization.',
    }),
    ApiResponse({ status: 409, description: 'A draft for the supplier exists, or purchasing from it is blocked.' }),
  );
}

export function ApiAddItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an item',
      description:
        'Adds an item both sites carry to a draft transfer, in a unit it converts to exactly; the quantity is kept in its stock unit too. Serial-tracked items are not transferred.',
    }),
    transferId,
    ApiBody({ type: AddStockTransferItemDto }),
    ApiResponse({ status: 201, description: 'Item added.', type: CreatedStockTransferItemResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The item is not carried by both sites, the unit does not convert, or the quantity is inexact.',
    }),
    ApiResponse({ status: 409, description: 'The item is already on the transfer, or the transfer is not a draft.' }),
    notFound,
  );
}

export function ApiCreateIssue() {
  return applyDecorators(
    ApiOperation({
      summary: 'Issue stock',
      description:
        "The supplying site issues stock from its batches against a requested transfer, in part or in full. Stock moves at cost to the receiving site's In Transit location. Between sites under one tax registration it goes on a delivery note; between two, a tax invoice is raised. A transport document is required where a rule for the supplying site's country or region sets one and the value reaches its threshold (a tax invoice is checked against its total).",
    }),
    transferId,
    ApiBody({ type: CreateStockTransferIssueDto }),
    ApiResponse({ status: 201, description: 'Stock issued.', type: CreatedStockTransferIssueResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A batch is not free, more than is free or left to issue, a fraction of a whole unit, a future date, a site with no tax registration for a tax invoice, a transport document missing where one is required (field transportDocument.number), or one given where none is.',
    }),
    ApiResponse({ status: 409, description: 'The transfer is not requested, or the site does not supply it.' }),
    notFound,
  );
}

export function ApiCreateReceipt() {
  return applyDecorators(
    ApiOperation({
      summary: 'Receive stock',
      description:
        'The receiving site receives stock in transit, in part or in full, into its storage locations at the cost it was issued at. The transfer completes once everything issued is received or written off and nothing is left to issue.',
    }),
    transferId,
    ApiBody({ type: CreateStockTransferReceiptDto }),
    ApiResponse({ status: 201, description: 'Stock received.', type: CreatedStockTransferReceiptResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A line is not in transit, more than is in transit, a fraction of a whole unit, a future date, or not a storage location of the site.',
    }),
    ApiResponse({ status: 409, description: 'The site does not receive this transfer.' }),
    notFound,
  );
}

export function ApiCreateWriteOff() {
  return applyDecorators(
    ApiOperation({
      summary: 'Write off stock in transit',
      description:
        "The receiving site writes off stock in transit that will not arrive, with a reason. It is posted as a receipt of written-off lines and leaves the In Transit location. Between two legal entities lossBorneBy says whose loss it is: SUPPLYING raises the supplying company's credit note on its invoice at the transfer price and books it against the receiving company's copy; RECEIVING leaves the invoice as it stands.",
    }),
    transferId,
    ApiBody({ type: CreateStockTransferWriteOffDto }),
    ApiResponse({ status: 201, description: 'Stock written off.', type: CreatedStockTransferReceiptResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A line is not in transit, more than is in transit, or lossBorneBy missing between legal entities or given within one.',
    }),
    ApiResponse({ status: 409, description: 'The site does not receive this transfer.' }),
    notFound,
  );
}

export function ApiUpdateItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an item',
      description: "Changes a draft transfer item's unit, quantity or needed-by date.",
    }),
    transferId,
    itemId,
    ApiBody({ type: UpdateStockTransferItemDto }),
    ApiResponse({ status: 200, description: 'Item updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The unit does not convert, or the quantity is inexact.' }),
    ApiResponse({ status: 409, description: 'The transfer is not a draft.' }),
    notFound,
  );
}

export function ApiChangeNotes() {
  return applyDecorators(
    ApiOperation({ summary: 'Change the notes', description: 'Changes the notes on a transfer the site receives.' }),
    transferId,
    ApiBody({ type: ChangeStockTransferNotesDto }),
    ApiResponse({ status: 200, description: 'Notes changed.', type: SuccessResponseDto }),
    notFound,
  );
}

export function ApiRequest() {
  return applyDecorators(
    ApiOperation({
      summary: 'Request a stock transfer',
      description:
        "Sends a draft transfer with items to its supplying site, taking both sites' tax registrations as they are now; they decide whether its issues go on a delivery note or a tax invoice.",
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Stock transfer requested.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The transfer is not a draft, or has no items.' }),
    notFound,
  );
}

export function ApiReverseIssue() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reverse an issue',
      description:
        "The supplying site takes back an issue nothing of which has arrived: the stock returns to the batches it was picked from at their cost, leaves the receiving site's In Transit location, and both ledgers record it. A tax invoice is credited in full by a credit note, booked against the receiving company's copy when the sites belong to two legal entities.",
    }),
    transferId,
    ApiParam({ name: 'issueId', description: 'Issue ID' }),
    ApiBody({ type: ReverseStockTransferIssueDto }),
    ApiResponse({ status: 200, description: 'Issue reversed.' }),
    ApiResponse({
      status: 400,
      description:
        'The site does not supply this transfer, the issue is already reversed, something of it has arrived, or the transfer is no longer open.',
    }),
    notFound,
  );
}

export function ApiCancel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a stock transfer',
      description: 'Cancels a whole transfer nothing of which is issued yet, saving why.',
    }),
    transferId,
    ApiBody({ type: CancelStockTransferDto }),
    ApiResponse({ status: 200, description: 'Stock transfer cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'Something is issued, or the transfer changed meanwhile.' }),
    notFound,
  );
}

export function ApiCancelItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel what is left of an item',
      description:
        'Cancels what of a requested item is not issued yet, saving why. A transfer with every item cancelled and nothing issued is cancelled.',
    }),
    transferId,
    itemId,
    ApiBody({ type: CancelStockTransferDto }),
    ApiResponse({ status: 200, description: 'Item remainder cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'Nothing is left to issue, or the transfer is not requested.' }),
    notFound,
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a stock transfer',
      description:
        'Returns a transfer either of its sites sees: both sites with their tax registration numbers as taken on request, the supplier, the purchasing organization, notes, progress and timestamps.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Stock transfer retrieved.', type: StockTransferResponseDto }),
    notFound,
  );
}

export function ApiFindIssueById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get an issue',
      description:
        'Returns one issue with its batches, value at cost, transport document and tax invoice. The receiving site does not see the locations it left from.',
    }),
    issueId,
    ApiResponse({ status: 200, description: 'Issue retrieved.', type: StockTransferIssueResponseDto }),
    ApiResponse({ status: 404, description: 'Issue not found.' }),
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List stock transfers',
      description:
        "Returns a page of the transfers to the site (view=INCOMING, every status) or of those it supplies (view=OUTGOING, requested and completed), using the user's saved table state.",
    }),
    ApiQuery({ type: StockTransfersTableQueryDto }),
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
      summary: 'Get what the site can do with a transfer',
      description:
        'Returns the actions open to the site now — the receiving site edits, requests, cancels, deletes and receives; the supplying site issues — and why each other one is blocked.',
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Actions retrieved.', type: StockTransferActionsResponseDto }),
    notFound,
  );
}

export function ApiFindIssuePlan() {
  return applyDecorators(
    ApiOperation({
      summary: 'Propose an issue',
      description:
        "Returns, per item left to issue, every batch of the supplying site with free stock, earliest expiry first, with what the plan takes from each; the document an issue makes, its value at cost and the transport document the supplying site's country or region requires, if any, and whether the value reaches its threshold.",
    }),
    transferId,
    ApiResponse({ status: 200, description: 'Issue plan retrieved.', type: StockTransferIssuePlanResponseDto }),
    notFound,
  );
}

export function ApiFindReceiptPlan() {
  return applyDecorators(
    ApiOperation({
      summary: 'List what is in transit',
      description: 'Returns every issued batch still on its way to the site, with what of it is in transit.',
    }),
    transferId,
    ApiResponse({
      status: 200,
      description: 'Receipt plan retrieved.',
      type: [StockTransferReceiptPlanLineResponseDto],
    }),
    notFound,
  );
}

export function ApiDownloadDeliveryNotePdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a delivery note PDF',
      description:
        "Streams a delivery note issue as an A4 delivery note: consigner and consignee with their tax registration number and address, the note's number and date, the transport document, and per batch the item, commodity code, batch, expiry, quantity and cost.",
    }),
    issueId,
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    ApiResponse({ status: 400, description: 'The issue went out on a tax invoice.' }),
    ApiResponse({ status: 404, description: 'Issue not found.' }),
  );
}

export function ApiDelete() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a stock transfer', description: 'Deletes a draft transfer with its items.' }),
    transferId,
    ApiResponse({ status: 200, description: 'Stock transfer deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The transfer is not a draft.' }),
    notFound,
  );
}

export function ApiDeleteItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an item', description: 'Removes an item from a draft transfer.' }),
    transferId,
    itemId,
    ApiResponse({ status: 200, description: 'Item removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The transfer is not a draft.' }),
    notFound,
  );
}
