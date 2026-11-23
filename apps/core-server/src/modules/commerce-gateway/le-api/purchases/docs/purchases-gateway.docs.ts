import { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { BulkCreatePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseMinQuotationsDto } from '@commerce/purchases/dto/request/change-purchase-min-quotations.dto';
import { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import { ClosePurchaseDto } from '@commerce/purchases/dto/request/close-purchase.dto';
import { CreatePurchaseAllocationDto } from '@commerce/purchases/dto/request/create-purchase-allocation.dto';
import { CreatePurchaseAllocationsFromQuotationDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-quotation.dto';
import { CreatePurchaseItemDto } from '@commerce/purchases/dto/request/create-purchase-item.dto';
import { DisablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/disable-purchase-quotations.dto';
import { EnablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/enable-purchase-quotations.dto';
import { LeCreateDirectReceiptDto } from '@commerce/purchases/dto/request/le-create-direct-receipt.dto';
import { LeCreatePurchaseDto } from '@commerce/purchases/dto/request/le-create-purchase.dto';
import { LeCreatePurchaseSupplierInvoiceDto } from '@commerce/purchases/dto/request/le-create-purchase-supplier-invoice.dto';
import { LeCreateReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/le-create-receive-with-invoice.dto';
import { LeReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/le-receive-with-invoice.dto';
import { OrderPurchaseAllocationsDto } from '@commerce/purchases/dto/request/order-purchase-allocations.dto';
import { PurchaseItemIdsDto } from '@commerce/purchases/dto/request/purchase-item-ids.dto';
import { ReleaseListedPurchaseItemsDto } from '@commerce/purchases/dto/request/release-listed-purchase-items.dto';
import { ReleasePurchaseItemsDto } from '@commerce/purchases/dto/request/release-purchase-items.dto';
import { RequestPurchaseQuotationDto } from '@commerce/purchases/dto/request/request-purchase-quotation.dto';
import { UpdatePurchaseAllocationDto } from '@commerce/purchases/dto/request/update-purchase-allocation.dto';
import { UpdatePurchaseItemDto } from '@commerce/purchases/dto/request/update-purchase-item.dto';
import { UpdatePurchaseSettingsDto } from '@commerce/purchases/dto/request/update-purchase-settings.dto';
import { CreatedPurchaseAllocationResponseDto } from '@commerce/purchases/dto/response/created-purchase-allocation-response.dto';
import { CreatedPurchaseItemResponseDto } from '@commerce/purchases/dto/response/created-purchase-item-response.dto';
import { CreatedPurchaseItemsResponseDto } from '@commerce/purchases/dto/response/created-purchase-items-response.dto';
import { CreatedPurchaseResponseDto } from '@commerce/purchases/dto/response/created-purchase-response.dto';
import { CreatedPurchaseSupplierInvoiceResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-invoice-response.dto';
import { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import {
  PurchaseActionsResponseDto,
  PurchaseCountsResponseDto,
  PurchaseDetailResponseDto,
  PurchaseProgressSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-detail-response.dto';
import { PurchaseItemCandidateTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-candidate-table-response.dto';
import { PurchaseItemListTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-list-response.dto';
import {
  PurchaseItemComparisonTableResponseDto,
  PurchaseItemFacetsResponseDto,
  PurchaseItemTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-table-response.dto';
import {
  PurchaseItemAllocationTableResponseDto,
  PurchaseItemCountsResponseDto,
  PurchaseItemDocumentTableResponseDto,
  PurchaseItemProgressResponseDto,
  PurchaseItemQuoteTableResponseDto,
  PurchaseItemSiteStockResponseDto,
  PurchaseItemViewResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-view-response.dto';
import { PurchaseQuotationTableResponseDto } from '@commerce/purchases/dto/response/purchase-quotation-response.dto';
import { PurchaseReleasePreviewResponseDto } from '@commerce/purchases/dto/response/purchase-release-preview-response.dto';
import { PurchaseSettingsRowResponseDto } from '@commerce/purchases/dto/response/purchase-settings-response.dto';
import {
  PurchaseSupplierDocumentsResponseDto,
  PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import { PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
import { RequestedPurchaseQuotationResponseDto } from '@commerce/purchases/dto/response/requested-purchase-quotation-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchases',
      description:
        "Returns a page of the purchases of the legal entity's site chosen in the context bar, using the user's saved table state.",
    }),
    ApiResponse({ status: 200, description: 'Purchases retrieved.', type: PurchaseTableResponseDto }),
  );
}

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a purchase',
      description: "Creates a Requesting purchase at one of the legal entity's sites, optionally with its items.",
    }),
    ApiBody({ type: LeCreatePurchaseDto }),
    ApiResponse({ status: 201, description: 'Purchase created.', type: CreatedPurchaseResponseDto }),
    ApiResponse({ status: 400, description: "Validation failed, or the site is not one of the legal entity's." }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchase',
      description:
        'Returns the purchase with its site. Its counts, progress and actions come from `:id/counts`, `:id/progress` and `:id/actions`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase retrieved.', type: PurchaseDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiChangeNotes() {
  return applyDecorators(
    ApiOperation({
      summary: "Change a purchase's notes",
      description: "Changes an open purchase's notes; null clears them.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: ChangePurchaseNotesDto }),
    ApiResponse({ status: 200, description: 'Notes changed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open.' }),
  );
}

export function ApiEnableQuotations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Require quotations on a purchase',
      description:
        'Requires each item to have the given number of posted quotations before it is released. Only while no item of ' +
        'the purchase is released; the change is recorded with who made it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: EnablePurchaseQuotationsDto }),
    ApiResponse({ status: 200, description: 'Quotations required.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description: 'The purchase is not open, already requires quotations, or an item is released.',
    }),
  );
}

export function ApiDisableQuotations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Stop requiring quotations on a purchase',
      description: 'Stops requiring quotations on an open purchase; the reason is recorded with who made the change.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: DisablePurchaseQuotationsDto }),
    ApiResponse({ status: 200, description: 'Quotations no longer required.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open or does not require quotations.' }),
  );
}

export function ApiChangeMinQuotations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change the minimum quotations of a purchase',
      description:
        'Changes how many posted quotations each item needs before it is released; lowering it needs a reason. ' +
        'The change is recorded with who made it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: ChangePurchaseMinQuotationsDto }),
    ApiResponse({ status: 200, description: 'Minimum changed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The minimum is unchanged, or lowered without a reason.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open or does not require quotations.' }),
  );
}

export function ApiCancel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a purchase',
      description:
        'Cancels the purchase with a reason while nothing of it is received or invoiced: its schedule lines come off draft purchase orders and what is open on sent ones is cancelled.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CancelPurchaseDto }),
    ApiResponse({ status: 200, description: 'Purchase cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase can no longer be cancelled.' }),
  );
}

export function ApiDelete() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a purchase',
      description:
        'Deletes the purchase, its items and allocations. Only possible while the purchase is open and none of its items is released; cancel it otherwise.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description: 'The purchase is no longer open, or an item is released.',
    }),
  );
}

export function ApiCreateItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an item',
      description:
        'Adds an inventory item the purchase does not have yet; an item already on it is refused — change its quantity instead.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreatePurchaseItemDto }),
    ApiResponse({ status: 201, description: 'Item added.', type: CreatedPurchaseItemResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or already has the item.' }),
  );
}

export function ApiBulkCreateItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add many items',
      description:
        'Adds the picked items to an open purchase in one go, each a new line with the quantity sent for it (at most 500, each item once). Refused whole when any item cannot be added — each named in `errors` as `items.<inventoryItemId>`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkCreatePurchaseItemsDto }),
    ApiResponse({ status: 201, description: 'Items added.', type: CreatedPurchaseItemsResponseDto }),
    ApiResponse({ status: 400, description: 'No items, an item sent twice, or a malformed quantity.' }),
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
    ApiOperation({ summary: 'Update an item', description: "Changes an item's quantity, date or notes." }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
    ApiBody({ type: UpdatePurchaseItemDto }),
    ApiResponse({ status: 200, description: 'Item updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer Requesting.' }),
  );
}

export function ApiDeleteItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an item', description: 'Removes an item from the purchase.' }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
    ApiResponse({ status: 200, description: 'Item removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer Requesting.' }),
  );
}

export function ApiBulkDeleteItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove many items',
      description:
        'Removes the selected items from an open purchase in one statement: the whole selection goes or none of it does (at most 500). Refused when any is no longer on the purchase or is allocated — each allocated one named in `errors` as `itemIds.<itemId>`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkDeletePurchaseItemsDto }),
    ApiResponse({ status: 200, description: 'Items removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No items, or a malformed ID.' }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an item is no longer on it.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or an item is allocated.' }),
  );
}

export function ApiRequestQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Request a quotation',
      description:
        "Creates a draft legal-entity quotation from the supplier linked to the purchase, one line per item. It is priced and posted in the legal entity's supplier quotations.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: RequestPurchaseQuotationDto }),
    ApiResponse({ status: 201, description: 'Quotation requested.', type: RequestedPurchaseQuotationResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or supplier not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not collecting quotations.' }),
  );
}

export function ApiCreateAllocation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Allocate an item',
      description: 'Sources part of an unreleased item from an enrolled supplier, one allocation per supplier.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreatePurchaseAllocationDto }),
    ApiResponse({ status: 201, description: 'Allocation created.', type: CreatedPurchaseAllocationResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase, item or supplier enrollment not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open, or the item is released.' }),
  );
}

export function ApiCreateAllocationsFromQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Allocate from quotation lines',
      description: "Sources items from posted quotation lines, at the quotation's unit, price and scheme.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreatePurchaseAllocationsFromQuotationDto }),
    ApiResponse({ status: 201, description: 'Allocations created.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or quotation line not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open, or an item is released.' }),
  );
}

export function ApiUpdateAllocation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an allocation',
      description: "Changes an allocation's unit, quantity, price or scheme.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'allocationId', description: 'Allocation ID' }),
    ApiBody({ type: UpdatePurchaseAllocationDto }),
    ApiResponse({ status: 200, description: 'Allocation updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or allocation not found.' }),
    ApiResponse({ status: 409, description: "The allocation's item is released." }),
  );
}

export function ApiDeleteAllocation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove an allocation',
      description: 'Removes an allocation of an unreleased item.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'allocationId', description: 'Allocation ID' }),
    ApiResponse({ status: 200, description: 'Allocation removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or allocation not found.' }),
    ApiResponse({ status: 409, description: "The allocation's item is released." }),
  );
}

export function ApiReleaseItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Release items for ordering',
      description:
        "Releases the selected fully allocated items (at most 500). Allocations of suppliers that order on purchase orders join the supplier's open draft PO at the purchase's site in their currency, a new draft being made when none is open; direct purchase types wait for a direct receipt or Receive with Invoice. Refused whole when any item cannot be released — each named in `errors` as `itemIds.<itemId>`. Preview with release-preview first.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: ReleasePurchaseItemsDto }),
    ApiResponse({ status: 200, description: 'Items released.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No items, an item sent twice, or a rate missing for a new draft PO.' }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an item is not on it.' }),
    ApiResponse({
      status: 409,
      description: 'The purchase is not open or closed for receiving, or an item cannot be released.',
    }),
  );
}

export function ApiUnreleaseItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Unrelease items',
      description:
        'Takes the selected released items back to allocating while nothing of them is past a draft PO: their schedule lines come off the drafts and a draft left empty is deleted. Refused whole otherwise — each named in `errors` as `itemIds.<itemId>`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: PurchaseItemIdsDto }),
    ApiResponse({ status: 200, description: 'Items unreleased.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an item is not on it.' }),
    ApiResponse({ status: 409, description: 'An item is on a purchase order past its draft.' }),
  );
}

export function ApiFindReleasePreview() {
  return applyDecorators(
    ApiOperation({
      summary: 'Preview releasing items',
      description:
        'Returns, for the selected items, the draft POs the release joins or opens (per supplier and currency), the currencies that need an exchange rate, the items that wait for a direct receipt and what keeps each item from being released. A POST because it carries the item list; it changes nothing.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: PurchaseItemIdsDto }),
    ApiResponse({ status: 200, description: 'Preview retrieved.', type: PurchaseReleasePreviewResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an item is not on it.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open or closed for receiving.' }),
  );
}

export function ApiFindSuppliers() {
  return applyDecorators(
    ApiOperation({
      summary: "Summarize a purchase's suppliers",
      description:
        "Returns one row per supplier the purchase's items are allocated to, by name: how many items, what they are sourced at in the legal entity's currency, how much is allocated, on a draft, ordered, received and invoiced in primary units, and the POs scheduling them.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Suppliers retrieved.', type: [PurchaseSupplierSummaryResponseDto] }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiCreateDirectReceipt() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a direct receipt',
      description:
        "Records what a supplier delivered at one of the legal entity's sites against released allocations of direct receipt purchases, across purchases: one confirmed purchase order per currency at the received quantities, an inbound delivery behind the receipt and a draft goods receipt, completed and posted in Goods Receipts. Discarding the receipt deletes that order.",
    }),
    ApiBody({ type: LeCreateDirectReceiptDto }),
    ApiResponse({ status: 201, description: 'Direct receipt drafted.', type: CreatedGoodsReceiptResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "A line is not an open allocation of the supplier, exceeds its open quantity or has no price, an exchange rate is missing, or the site is not one of the legal entity's.",
    }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 409, description: 'A purchase is no longer receiving.' }),
  );
}

export function ApiFindDirectReceiptOpenLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List direct receipt open lines',
      description:
        "Returns the supplier's released allocations at one of the legal entity's sites a direct receipt may still receive, with what is open of each in its own and the primary unit — the direct receipt line picker.",
    }),
    ApiParam({ name: 'siteId', description: "One of the legal entity's sites" }),
    ApiResponse({ status: 200, description: 'Open lines retrieved.', type: [DirectReceiptOpenLineResponseDto] }),
    ApiResponse({ status: 400, description: "The site is not one of the legal entity's." }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
  );
}

export function ApiCreateSupplierInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a supplier invoice',
      description:
        "Drafts a supplier invoice at one of the legal entity's sites with one line per posted receipt lot of the supplier's purchase orders invoiced on their own still to invoice, at the order line price; only the given purchases when named. It is edited and posted in Supplier Invoices.",
    }),
    ApiBody({ type: LeCreatePurchaseSupplierInvoiceDto }),
    ApiResponse({
      status: 201,
      description: 'Supplier invoice drafted.',
      type: CreatedPurchaseSupplierInvoiceResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        "Nothing is left to invoice, or the exchange rate is missing, or the site is not one of the legal entity's.",
    }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiFindReceiveWithInvoiceOpenLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List Receive with Invoice open lines',
      description:
        "Returns what an invoice of the supplier at one of the legal entity's sites may still receive — its released direct purchase allocations not yet on a purchase order and the lines of its confirmed orders invoiced with the goods — each in its own unit: the Receive with Invoice line picker.",
    }),
    ApiParam({ name: 'siteId', description: "One of the legal entity's sites" }),
    ApiResponse({ status: 200, description: 'Open lines retrieved.', type: [ReceiveWithInvoiceOpenLineResponseDto] }),
    ApiResponse({ status: 400, description: "The site is not one of the legal entity's." }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
  );
}

export function ApiCreateReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a Receive with Invoice',
      description:
        "Enters the supplier's invoice once at one of the legal entity's sites: the direct purchase allocations it receives go on one confirmed purchase order, ordered lines are received on their own, with an inbound delivery and a draft goods receipt of the invoiced lines and one draft invoice naming their lots.",
    }),
    ApiBody({ type: LeCreateReceiveWithInvoiceDto }),
    ApiResponse({
      status: 201,
      description: 'Receive with Invoice drafted.',
      type: CreatedPurchaseSupplierInvoiceResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        "A line names neither or both of allocationId and purchaseOrderItemId, is not open to the supplier, exceeds its open quantity or misses its batch, the exchange rate is missing, or the site is not one of the legal entity's.",
    }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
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
    ApiBody({ type: LeReceiveWithInvoiceDto }),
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

export function ApiClose() {
  return applyDecorators(
    ApiOperation({
      summary: 'Close a purchase',
      description:
        'Closes the purchase for receiving once something is received: schedule lines come off draft purchase orders, what is open on sent ones is cancelled, allocations never ordered are dropped and every item is lowered to what is ordered of it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: ClosePurchaseDto }),
    ApiResponse({ status: 200, description: 'Purchase closed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description: 'Nothing is received yet, or goods are on their way or a draft receipt or invoice is open.',
    }),
  );
}

export function ApiFindItemById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchase item',
      description:
        "Returns one item as its own page shows it: the item with its category and tax class, whether its unit can be split, and what stops it being bought at the purchase's site. Its allocations, quotes, documents, progress and site stock each have their own endpoint.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
    ApiResponse({ status: 200, description: 'Item retrieved.', type: PurchaseItemViewResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiGetItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's items table",
      description:
        'Returns one page of the items with how much of each is allocated, ordered, on its way, received and invoiced, filtered by the saved table state (bucket, category, supplier, search).',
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
        "Returns one page of the items the purchase's site carries that the purchase does not hold yet — each with its stock and levels there, what is already on order (open POs and other Open purchases), the suggested quantity up to its maximum and the units it can be entered in — filtered by the saved Add Items table state (stock status, category, search).",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Candidates retrieved.', type: PurchaseItemCandidateTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiGetItemComparisonTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Compare a purchase's quotations by item",
      description:
        'Returns one page of the items, each with the quotation lines quoting it (cheapest per primary unit first within each currency) and its allocations.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Comparison retrieved.', type: PurchaseItemComparisonTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiGetQuotationsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase's quotations table",
      description: 'Returns one page of the quotations linked to the purchase, drafts included, without their lines.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Quotations retrieved.', type: PurchaseQuotationTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a purchase's items, suppliers and quotations",
      description:
        'Counts its item lines, the suppliers its items are allocated to and the quotations requested for it.',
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
        'Returns how far its items have got (allocated, ordered, on their way, received, invoiced) and where it stands as a whole.',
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
      description: 'Returns the purchase-level actions available to the caller and why each blocked one is blocked.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Actions retrieved.', type: PurchaseActionsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindItemFacets() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a purchase's items by bucket",
      description:
        'Counts the items still to allocate, short of quotations, allocated but not released, ready to order, on a draft PO, ordered, on their way, received and invoiced.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: PurchaseItemFacetsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiFindDocuments() {
  return applyDecorators(
    ApiOperation({
      summary: "List a purchase's documents",
      description:
        "Returns, per supplier the purchase's items are allocated to, the purchase orders scheduling them and the deliveries, receipts and invoices on those orders.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Documents retrieved.', type: [PurchaseSupplierDocumentsResponseDto] }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

const ITEM_PARAMS = [
  ApiParam({ name: 'id', description: 'Purchase ID' }),
  ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
];

export function ApiGetItemAllocationsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase item's allocations table",
      description:
        "Returns one page of the item's allocations, each with its supplier, its state (not released, ready, on a draft, pending approval, ordered, received, invoiced), the POs scheduling it and how much is on a draft, ordered, received and invoiced, filtered and sorted by the saved table state.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Allocations retrieved.', type: PurchaseItemAllocationTableResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
  );
}

export function ApiGetItemQuotesTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase item's quotes table",
      description:
        "Returns one page of the purchase's quotation lines that quote the item, each priced per primary unit; the cheapest per currency among the posted quotes valid today is marked lowest.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Quotes retrieved.', type: PurchaseItemQuoteTableResponseDto }),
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
      summary: "Get a purchase item's stock at the purchase's site",
      description:
        "Returns how the purchase's site carries the item (purchasing status, replenishment and levels) and the stock it holds there by location, valued in the legal entity's currency; null while the site does not carry it.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Site stock retrieved.', type: PurchaseItemSiteStockResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiUpdateSettings() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a site's purchasing rules",
      description:
        "Sets whether one of the legal entity's sites buys an item only from suppliers that have it set up there, and " +
        'whether its sent purchase orders set those supplier items up with the price they paid.',
    }),
    ApiParam({ name: 'siteId', description: "One of the legal entity's sites" }),
    ApiBody({ type: UpdatePurchaseSettingsDto }),
    ApiResponse({ status: 200, description: 'Purchasing rules updated.', type: SuccessResponseDto }),
  );
}

export function ApiFindSettings() {
  return applyDecorators(
    ApiOperation({
      summary: "List the sites' purchasing rules",
      description: 'Returns every site of the legal entity with its purchasing rules, the defaults where none are set.',
    }),
    ApiResponse({ status: 200, description: 'Purchasing rules retrieved.', type: [PurchaseSettingsRowResponseDto] }),
  );
}

export function ApiGetItemListTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchase items across purchases',
      description:
        "Returns one page of the items on the legal entity's Open purchases, one row per allocation (an item without one as its own row, supplier null), each with its purchase, supplier, purchase type, where it stands with its PO numbers, its quantities (also in the item's display unit) and the item's stock at the purchase's site — filtered by the saved table state (bucket, supplier, category, search on item name, code or purchase number). The context bar's site filter narrows it to one site.",
    }),
    ApiResponse({ status: 200, description: 'Purchase items retrieved.', type: PurchaseItemListTableResponseDto }),
  );
}

export function ApiReleaseListedItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Release items across purchases',
      description:
        "Releases the selected fully allocated items (at most 500) of any Open purchases, each purchase's items as one release and all in one transaction. Allocations of suppliers that order on purchase orders join the supplier's open draft PO at the purchase's site in their currency; direct purchase types wait to be received. Refused whole when any item cannot be released — each named in `errors` as `itemIds.<itemId>`.",
    }),
    ApiBody({ type: ReleaseListedPurchaseItemsDto }),
    ApiResponse({ status: 200, description: 'Items released.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No items, an item sent twice, or a rate missing for a new draft PO.' }),
    ApiResponse({ status: 404, description: 'An item not found.' }),
    ApiResponse({
      status: 409,
      description: 'A purchase is not open or closed for receiving, or an item cannot be released.',
    }),
  );
}

export function ApiOrderListedItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Put released allocations on draft POs',
      description:
        "Puts what the selected allocations (at most 500) still have to order onto their suppliers' open draft PO at each purchase's site in their currency, a new draft being made when none is open (a foreign-currency one needs its rate). Refused whole when any allocation is not released, is not of a type that orders on purchase orders, has nothing left to order, or its supplier or item cannot be bought — each named in `errors` as `allocationIds.<allocationId>`.",
    }),
    ApiBody({ type: OrderPurchaseAllocationsDto }),
    ApiResponse({ status: 200, description: 'Allocations put on draft purchase orders.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'No allocations, one sent twice, or a rate missing for a new draft PO (Exchange Rate Required).',
    }),
    ApiResponse({ status: 404, description: 'An allocation not found.' }),
    ApiResponse({ status: 409, description: 'An allocation cannot be put on a draft purchase order.' }),
  );
}
