import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { BulkCreateSitePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-site-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import { BulkSetPurchaseItemsNeededByDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-needed-by.dto';
import { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import { CreatePurchaseSupplierBillingDto } from '@commerce/purchases/dto/request/create-purchase-supplier-billing.dto';
import { CreateSitePurchaseDto } from '@commerce/purchases/dto/request/create-site-purchase.dto';
import { CreateSitePurchaseItemDto } from '@commerce/purchases/dto/request/create-site-purchase-item.dto';
import { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import { UpdateSitePurchaseItemDto } from '@commerce/purchases/dto/request/update-site-purchase-item.dto';
import { CreatedPurchaseItemResponseDto } from '@commerce/purchases/dto/response/created-purchase-item-response.dto';
import { CreatedPurchaseItemsResponseDto } from '@commerce/purchases/dto/response/created-purchase-items-response.dto';
import { CreatedPurchaseResponseDto } from '@commerce/purchases/dto/response/created-purchase-response.dto';
import { CreatedPurchaseSupplierBillingResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-billing-response.dto';
import { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import { PurchaseActivityPageResponseDto } from '@commerce/purchases/dto/response/purchase-activity-page-response.dto';
import {
  PurchaseActionsResponseDto,
  PurchaseCountsResponseDto,
  PurchaseProgressSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-detail-response.dto';
import { PurchaseItemCandidateTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-candidate-table-response.dto';
import {
  PurchaseItemFacetsResponseDto,
  PurchaseItemTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-table-response.dto';
import {
  PurchaseItemAllocationTableResponseDto,
  PurchaseItemCountsResponseDto,
  PurchaseItemDocumentTableResponseDto,
  PurchaseItemProgressResponseDto,
  PurchaseItemSiteStockResponseDto,
  PurchaseItemViewResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-view-response.dto';
import { PurchaseResponseDto } from '@commerce/purchases/dto/response/purchase-response.dto';
import {
  PurchaseSupplierDocumentsResponseDto,
  PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import { PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateDirectReceipt() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a direct receipt',
      description:
        'Records what a supplier delivered at the site against released allocations of direct receipt purchases, across purchases: one confirmed purchase order per currency at the received quantities, an inbound delivery behind the receipt and a draft goods receipt, completed and posted in Goods Receipts. Discarding the receipt deletes that order.',
    }),
    ApiBody({ type: CreateDirectReceiptDto }),
    ApiResponse({ status: 201, description: 'Direct receipt drafted.', type: CreatedGoodsReceiptResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A line is not an open allocation of the supplier, exceeds its open quantity or has no price, or an exchange rate is missing.',
    }),
    ApiResponse({ status: 409, description: 'A purchase is no longer receiving.' }),
  );
}

export function ApiFindDirectReceiptOpenLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List direct receipt open lines',
      description:
        "Returns the supplier's released allocations at the site a direct receipt may still receive, with what is open of each in its own and the primary unit — the direct receipt line picker.",
    }),
    ApiResponse({ status: 200, description: 'Open lines retrieved.', type: [DirectReceiptOpenLineResponseDto] }),
  );
}

export function ApiCreateSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a supplier invoice',
      description:
        "Drafts a supplier invoice at the site with one line per posted receipt lot of the supplier's purchase orders invoiced on their own still to invoice, at the order line price; only the given purchases when named. It is edited and posted in Supplier Invoices.",
    }),
    ApiBody({ type: CreatePurchaseSupplierBillingDto }),
    ApiResponse({
      status: 201,
      description: 'Supplier invoice drafted.',
      type: CreatedPurchaseSupplierBillingResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Nothing is left to invoice, or the exchange rate is missing.' }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiFindReceiveWithInvoiceOpenLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List Receive with Invoice open lines',
      description:
        'Returns what an invoice of the supplier may still receive — its released direct purchase allocations not yet on a purchase order and the lines of its confirmed orders invoiced with the goods — each in its own unit: the Receive with Invoice line picker.',
    }),
    ApiResponse({ status: 200, description: 'Open lines retrieved.', type: [ReceiveWithInvoiceOpenLineResponseDto] }),
  );
}

export function ApiCreateReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a Receive with Invoice',
      description:
        "Enters the supplier's invoice once at the site: the direct purchase allocations it receives go on one confirmed purchase order, ordered lines are received on their own, with an inbound delivery and a draft goods receipt of the invoiced lines and one draft invoice naming their lots.",
    }),
    ApiBody({ type: ReceiveWithInvoiceDto }),
    ApiResponse({
      status: 201,
      description: 'Receive with Invoice drafted.',
      type: CreatedPurchaseSupplierBillingResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        'A line names neither or both of allocationId and purchaseOrderItemId, is not open to the supplier, exceeds its open quantity or misses its batch, or the exchange rate is missing.',
    }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiFindReceiveWithInvoiceById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a Receive with Invoice',
      description:
        'Returns the Receive with Invoice with its lines, the purchases and goods receipts it covers and, once posted, its holds.',
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiResponse({
      status: 200,
      description: 'Receive with Invoice retrieved.',
      type: ReceiveWithInvoiceDetailResponseDto,
    }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
  );
}

export function ApiUpdateReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a Receive with Invoice',
      description: 'Replaces a draft Receive with Invoice and every document it drafted.',
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiBody({ type: ReceiveWithInvoiceDto }),
    ApiResponse({ status: 200, description: 'Receive with Invoice updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A line names neither or both of allocationId and purchaseOrderItemId, is not open to the supplier, exceeds its open quantity or misses its batch, or the exchange rate is missing.',
    }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
    ApiResponse({
      status: 409,
      description: 'The Receive with Invoice is posted, or the invoice number is already used.',
    }),
  );
}

export function ApiPostReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a Receive with Invoice',
      description:
        "Posts the Receive with Invoice's draft goods receipts, landing the stock, then posts its invoice and computes its holds, in one transaction; holds never block posting.",
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiResponse({ status: 200, description: 'Receive with Invoice posted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
    ApiResponse({ status: 409, description: 'The Receive with Invoice is already posted.' }),
  );
}

export function ApiDiscardReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Discard a Receive with Invoice',
      description:
        'Deletes the draft Receive with Invoice, its draft goods receipts and inbound deliveries, and a purchase order it created that nothing else uses.',
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiResponse({ status: 200, description: 'Receive with Invoice discarded.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
    ApiResponse({ status: 409, description: 'The Receive with Invoice is posted.' }),
  );
}

const ITEM_PARAMS = [
  ApiParam({ name: 'id', description: 'Purchase ID' }),
  ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
];

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Raise a purchase',
      description:
        "Raises an open purchase at the site in one of the purchasing organizations serving it, for the site's own items: the site adds and changes them until the purchasing organization allocates or releases them, and the purchasing organization buys them.",
    }),
    ApiBody({ type: CreateSitePurchaseDto }),
    ApiResponse({ status: 201, description: 'Purchase raised.', type: CreatedPurchaseResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Validation failed, or the purchasing organization does not serve the site.',
    }),
  );
}

export function ApiCreateItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an item',
      description:
        'Adds an inventory item the site carries and may buy to an open purchase the site raised, for the purchasing group that buys the item at the site; an item already on it is refused — change its quantity instead.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreateSitePurchaseItemDto }),
    ApiResponse({ status: 201, description: 'Item added.', type: CreatedPurchaseItemResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The purchase is no longer open, already has the item, or the item is blocked or not carried at the site.',
    }),
  );
}

export function ApiBulkCreateItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add many items',
      description:
        'Adds the picked items to an open purchase the site raised in one go, each a new line with the quantity sent for it (at most 500, each item once). Refused whole when any item cannot be added — each named in `errors` as `items.<inventoryItemId>`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkCreateSitePurchaseItemsDto }),
    ApiResponse({ status: 201, description: 'Items added.', type: CreatedPurchaseItemsResponseDto }),
    ApiResponse({ status: 400, description: 'No items, an item sent twice, or a malformed quantity.' }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The purchase is no longer open, or an item is blocked, not carried at the site, already on the purchase or split where its unit cannot be.',
    }),
  );
}

export function ApiUpdateItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an item',
      description:
        'Changes the quantity, needed-by date or notes of an item on a purchase the site raised, while the purchasing organization has not allocated or released it.',
    }),
    ...ITEM_PARAMS,
    ApiBody({ type: UpdateSitePurchaseItemDto }),
    ApiResponse({ status: 200, description: 'Item updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or the item is allocated or released.' }),
  );
}

export function ApiBulkSetItemsNeededBy() {
  return applyDecorators(
    ApiOperation({
      summary: "Set many items' needed-by date",
      description:
        'Sets or clears (null) the needed-by date of up to 100 items on a purchase the site raised, while the purchasing organization has allocated or released none of them.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkSetPurchaseItemsNeededByDto }),
    ApiResponse({ status: 200, description: 'Needed-by date set.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase or an item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or an item is allocated or released.' }),
  );
}

export function ApiChangeNotes() {
  return applyDecorators(
    ApiOperation({
      summary: "Change a purchase's notes",
      description: 'Changes the notes of a purchase the site raised while it is open or closed; null clears them.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: ChangePurchaseNotesDto }),
    ApiResponse({ status: 200, description: 'Notes changed.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is completed or cancelled.' }),
  );
}

export function ApiCancel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a purchase',
      description:
        'Cancels an open purchase the site raised, with a reason, while it is a draft or rejected; once submitted the site withdraws it first, and once approved only the purchasing organization cancels it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CancelPurchaseDto }),
    ApiResponse({ status: 200, description: 'Purchase cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or it is submitted or approved.' }),
  );
}

export function ApiSubmit() {
  return applyDecorators(
    ApiOperation({
      summary: 'Submit a purchase for approval',
      description:
        "Sends a draft or rejected purchase the site raised, holding at least one item, to the purchasing organization for approval. From then on the site can't change it unless it withdraws it; once approved it is fixed for the site.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase submitted.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description: 'The purchase is not open, has no items, or is submitted or approved already.',
    }),
  );
}

export function ApiWithdraw() {
  return applyDecorators(
    ApiOperation({
      summary: 'Withdraw a submitted purchase',
      description:
        'Takes a submitted purchase the site raised back to a draft the site changes again, before the purchasing organization approves it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase withdrawn.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not submitted.' }),
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchase',
      description:
        "Returns a purchase the site sees — one it raised, or a purchasing organization's holding items for it — with its owner (`owner`: the site or the purchasing organization). Its counts, progress and actions come from `:id/counts`, `:id/progress` and `:id/actions`.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase retrieved.', type: PurchaseResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindItemById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchase item',
      description:
        "Returns one of the site's items on a purchase as its own page shows it: the item with its site, category and tax class, whether its unit can be split, and what stops it being bought at the site.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Item retrieved.', type: PurchaseItemViewResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchases',
      description:
        "Returns a page of the site's purchases using the user's saved table state, each counted over the site's items: those the site owns (`ownership=SITE`), the purchasing organizations' own purchases holding items for it (`ownership=CENTRAL`), or both when left out. The `status` filter takes where a purchase stands (`summary`: DRAFT, SUBMITTED, REJECTED, TO_SOURCE, SOURCING, RELEASED, ORDERED, PARTIALLY_RECEIVED, RECEIVED) or COMPLETED / CANCELLED.",
    }),
    ApiResponse({ status: 200, description: 'Purchases retrieved.', type: PurchaseTableResponseDto }),
    ApiResponse({ status: 400, description: 'The ownership is unknown.' }),
  );
}

export function ApiGetItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's items table",
      description:
        "Returns one page of the site's items on the purchase and how much of each is allocated, ordered, on its way, received and invoiced, filtered by the saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Items retrieved.', type: PurchaseItemTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiGetItemCandidatesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the items to add to a purchase',
      description:
        'Returns one page of the items the site carries that a purchase it raised does not hold yet — each with its stock and levels at the site, what is already on order, the suggested quantity up to its maximum and the units it can be entered in — filtered by the saved Add Items table state (stock status, category, search).',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Candidates retrieved.', type: PurchaseItemCandidateTableResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiGetItemAllocationsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase item's allocations table",
      description:
        "Returns one page of the item's allocations to suppliers as the purchasing organization made them, each with its state and how much is on a draft, ordered, received and invoiced. Read only for the site.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Allocations retrieved.', type: PurchaseItemAllocationTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiGetItemDocumentsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase item's documents table",
      description:
        'Returns one page of the document lines that move the item: its purchase order lines and the inbound delivery lines, goods receipt items and supplier invoice lines on them, quantities in the primary unit.',
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Documents retrieved.', type: PurchaseItemDocumentTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiFindCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a purchase's items, suppliers and quotations",
      description:
        "Counts the site's item lines on the purchase, the suppliers they are allocated to and the quotations requested for it.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: PurchaseCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindProgress() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's progress",
      description:
        "Returns how far the site's items on the purchase have got (allocated, ordered, on their way, received, invoiced) and where it stands as a whole.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Progress retrieved.', type: PurchaseProgressSummaryResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindActions() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's actions",
      description:
        'Returns what the site may do with the purchase — on one it raised: change notes, edit items while it is open, and cancel while nothing is allocated — and why each blocked action is blocked. Quotations, releasing, closing and deleting stay with the purchasing organization; its own purchases offer the site nothing.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Actions retrieved.', type: PurchaseActionsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindActivities() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's activity",
      description:
        "Returns the newest activities of the purchase and who did each, as the user's saved context asks (context state, slug <scope>-purchase-<id>-activity): the newest 50 before the point the feed jumped to (a createdAt lt condition; none means now), or with lastId and limit the next older ones. The feed saves a jump or filter to that context (PUT context-states) and loads this again.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Activity retrieved.', type: PurchaseActivityPageResponseDto }),
  );
}

export function ApiFindActivityCalendar() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's activity calendar",
      description:
        'Returns the first and last activity in the saved filters and the activities counted on the clock of the time zone asked for: by the hour when the history spans under 3 days (HOURS), by the day up to 40 days (DAYS), otherwise by the day over one year (YEAR: the year asked for, else the last activity’s). Only hours or days holding activity are listed; view is NONE while there is none.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Calendar retrieved.', type: ActivityCalendarResponseDto }),
  );
}

export function ApiFindItemFacets() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a purchase's items by bucket",
      description:
        "Counts the site's items on the purchase still to allocate, short of quotations, allocated but not released, ready to order, on a draft PO, ordered, on their way, received and invoiced.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: PurchaseItemFacetsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindItemCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a purchase item's allocations, quotes and documents",
      description: "Returns the counts a purchase item's page labels its tabs with.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: PurchaseItemCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiFindItemProgress() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase item's progress",
      description:
        'Returns how much of the item is allocated, ordered, on its way, received and invoiced, in its primary unit, in all and per supplier.',
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Progress retrieved.', type: PurchaseItemProgressResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiFindItemSiteStock() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase item's stock at the site",
      description:
        "Returns how the site carries the item (purchasing status, replenishment and levels) and the stock it holds by location, valued in the site's legal entity currency; null while the site does not carry it.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Site stock retrieved.', type: PurchaseItemSiteStockResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiFindSuppliers() {
  return applyDecorators(
    ApiOperation({
      summary: "List a purchase's suppliers",
      description:
        "Returns one row per supplier the site's items on the purchase are allocated to: how many items, what they are sourced at, how far its allocations got and the site's purchase orders scheduling them.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Suppliers retrieved.', type: [PurchaseSupplierSummaryResponseDto] }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindDocuments() {
  return applyDecorators(
    ApiOperation({
      summary: "List a purchase's documents",
      description:
        "Returns, per supplier the site's items on the purchase are allocated to, the site's purchase orders scheduling them and the deliveries, receipts and invoices on those orders.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Documents retrieved.', type: [PurchaseSupplierDocumentsResponseDto] }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiDeleteItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove an item',
      description:
        'Removes an item from a purchase the site raised, while the purchasing organization has not allocated or released it.',
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Item removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or the item is allocated or released.' }),
  );
}

export function ApiBulkDeleteItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove many items',
      description:
        'Removes the selected items from a purchase the site raised in one go: the whole selection goes or none of it does (at most 500). Refused when any is no longer on the purchase, or is allocated or released — each named in `errors` as `itemIds.<itemId>`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkDeletePurchaseItemsDto }),
    ApiResponse({ status: 200, description: 'Items removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No items, or a malformed ID.' }),
    ApiResponse({ status: 403, description: 'The site did not raise the purchase.' }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an item is no longer on it.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or an item is allocated or released.' }),
  );
}
