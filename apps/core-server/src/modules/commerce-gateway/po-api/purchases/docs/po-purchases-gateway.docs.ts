import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { PurchasingGroupChoiceDto } from '@commerce/inventory-item-sites/dto/request/purchasing-group-choice.dto';
import { SetSourcingRulesRequiredDto } from '@commerce/inventory-item-sites/dto/request/set-sourcing-rules-required.dto';
import { ItemSiteSourcingTableResponseDto } from '@commerce/inventory-item-sites/dto/response/item-site-sourcing-table-response.dto';
import { BulkCreatePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import { BulkSetPurchaseItemsDefaultOrderDateDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-default-order-date.dto';
import { BulkSetPurchaseItemsNeededByDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-needed-by.dto';
import { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseMinQuotationsDto } from '@commerce/purchases/dto/request/change-purchase-min-quotations.dto';
import { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import { ClosePurchaseDto } from '@commerce/purchases/dto/request/close-purchase.dto';
import { CreatePurchaseDto } from '@commerce/purchases/dto/request/create-purchase.dto';
import { CreatePurchaseAllocationDto } from '@commerce/purchases/dto/request/create-purchase-allocation.dto';
import { CreatePurchaseAllocationsFromPreferredDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-preferred.dto';
import { CreatePurchaseAllocationsFromQuotationDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-quotation.dto';
import { CreatePurchaseItemDto } from '@commerce/purchases/dto/request/create-purchase-item.dto';
import { DisablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/disable-purchase-quotations.dto';
import { EnablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/enable-purchase-quotations.dto';
import { OrderPurchaseAllocationsDto } from '@commerce/purchases/dto/request/order-purchase-allocations.dto';
import { PurchaseAllocationIdsDto } from '@commerce/purchases/dto/request/purchase-allocation-ids.dto';
import { PurchaseItemIdsDto } from '@commerce/purchases/dto/request/purchase-item-ids.dto';
import { RejectPurchaseDto } from '@commerce/purchases/dto/request/reject-purchase.dto';
import { ReleaseListedPurchaseItemsDto } from '@commerce/purchases/dto/request/release-listed-purchase-items.dto';
import { ReleasePurchaseAllocationsDto } from '@commerce/purchases/dto/request/release-purchase-allocations.dto';
import { ReleasePurchaseItemsDto } from '@commerce/purchases/dto/request/release-purchase-items.dto';
import { RequestPurchaseQuotationDto } from '@commerce/purchases/dto/request/request-purchase-quotation.dto';
import { UpdatePurchaseAllocationDto } from '@commerce/purchases/dto/request/update-purchase-allocation.dto';
import { UpdatePurchaseItemDto } from '@commerce/purchases/dto/request/update-purchase-item.dto';
import { UpdatePurchaseSettingsDto } from '@commerce/purchases/dto/request/update-purchase-settings.dto';
import { CreatedPurchaseAllocationResponseDto } from '@commerce/purchases/dto/response/created-purchase-allocation-response.dto';
import { CreatedPurchaseItemResponseDto } from '@commerce/purchases/dto/response/created-purchase-item-response.dto';
import { CreatedPurchaseItemsResponseDto } from '@commerce/purchases/dto/response/created-purchase-items-response.dto';
import { CreatedPurchaseResponseDto } from '@commerce/purchases/dto/response/created-purchase-response.dto';
import { PurchaseActivityPageResponseDto } from '@commerce/purchases/dto/response/purchase-activity-page-response.dto';
import {
  PurchaseActionsResponseDto,
  PurchaseCountsResponseDto,
  PurchaseProgressSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-detail-response.dto';
import { PurchaseItemCandidateTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-candidate-table-response.dto';
import { PurchaseItemListTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-list-response.dto';
import { PurchaseItemOrderMultipleResponseDto } from '@commerce/purchases/dto/response/purchase-item-order-multiple-response.dto';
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
import { PurchaseResponseDto } from '@commerce/purchases/dto/response/purchase-response.dto';
import { PurchaseSettingsRowResponseDto } from '@commerce/purchases/dto/response/purchase-settings-response.dto';
import {
  PurchaseSupplierDocumentsResponseDto,
  PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import { PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import { RequestedPurchaseQuotationResponseDto } from '@commerce/purchases/dto/response/requested-purchase-quotation-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchases',
      description:
        "Returns a page of the purchasing organization's purchases using the user's saved table state, each naming its owner (`owner`: the site or the purchasing organization). The `raisedBySiteId` filter takes site IDs and keeps the purchases those sites own; the `siteId` filter keeps those sites' own purchases and the purchasing organization's with items for them. The `status` filter takes where a purchase stands (`summary`: DRAFT, SUBMITTED, REJECTED, TO_SOURCE, SOURCING, RELEASED, ORDERED, PARTIALLY_RECEIVED, RECEIVED) or COMPLETED / CANCELLED.",
    }),
    ApiResponse({ status: 200, description: 'Purchases retrieved.', type: PurchaseTableResponseDto }),
  );
}

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a purchase',
      description:
        "Creates an open draft purchase in the purchasing organization; its items are added per site, and it is bought once a user with the approve permission approves it. Given `siteId`, the purchase is handed to that site instead, as the site's own draft it changes and submits for approval (the purchasing organization may still change it and approve it directly).",
    }),
    ApiBody({ type: CreatePurchaseDto }),
    ApiResponse({ status: 201, description: 'Purchase created.', type: CreatedPurchaseResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Validation failed, or the site is not one of the purchasing organization’s.',
    }),
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchase',
      description:
        'Returns the purchase with its purchasing organization and group, and its owner (`owner`: the site or the purchasing organization). Its counts, progress and actions come from `:id/counts`, `:id/progress` and `:id/actions`.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase retrieved.', type: PurchaseResponseDto }),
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

export function ApiSubmit() {
  return applyDecorators(
    ApiOperation({
      summary: 'Submit a purchase for approval',
      description:
        "Sends a draft or rejected purchase of the purchasing organization's own, holding at least one item, for approval by a user with the approve permission. A site's purchase is submitted by that site.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase submitted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({
      status: 409,
      description: "The purchase is not open, has no items, is a site's, or is submitted or approved already.",
    }),
  );
}

export function ApiWithdraw() {
  return applyDecorators(
    ApiOperation({
      summary: 'Withdraw a submitted purchase',
      description:
        "Takes a submitted purchase of the purchasing organization's own back to a draft, before it is approved. A site's purchase is withdrawn by that site.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase withdrawn.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: "The purchase is not submitted, or is a site's." }),
  );
}

export function ApiApprove() {
  return applyDecorators(
    ApiOperation({
      summary: 'Approve a purchase',
      description:
        "Approves an open purchase holding at least one item — a draft, submitted or rejected one alike, the purchasing organization's own or a site's. It is fixed for whoever raised it from then on, and the purchasing organization allocates, quotes, sets order dates and releases it.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Purchase approved.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open, has no items, or is approved already.' }),
  );
}

export function ApiReject() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reject a submitted purchase',
      description:
        'Sends a submitted purchase back to whoever raised it — the purchasing organization or a site — with a reason they see; they change it and submit it again.',
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: RejectPurchaseDto }),
    ApiResponse({ status: 200, description: 'Purchase rejected.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No reason given.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is not submitted.' }),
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
        "Adds an inventory item for one of the purchasing organization's sites that the purchase does not hold for that site yet; an item already on it for the site is refused — change its quantity instead. The item goes to the purchasing group given, else the site item's, else the purchase's. A default order date (not after today at the site) is the day its new allocations are ordered and priced on.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreatePurchaseItemDto }),
    ApiResponse({ status: 201, description: 'Item added.', type: CreatedPurchaseItemResponseDto }),
    ApiResponse({ status: 400, description: 'The default order date is after today at the site.' }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open, or already has the item for the site.' }),
  );
}

export function ApiBulkCreateItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add many items',
      description:
        "Adds the picked items for one of the purchasing organization's sites to an open purchase in one go, each a new line with the quantity sent for it (at most 500, each item once). Refused whole when any item cannot be added — each named in `errors` as `items.<inventoryItemId>`.",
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
    ApiOperation({
      summary: 'Update an item',
      description:
        "Changes an item's quantity, needed-by date, default order date, notes or purchasing group. A new default order date (not after today at the item's site) moves the item's unreleased allocations that kept the old one along with it, re-pricing those priced from the supplier's list on their new day, in one transaction.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
    ApiBody({ type: UpdatePurchaseItemDto }),
    ApiResponse({ status: 200, description: 'Item updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The default order date is after today at the site.' }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open.' }),
  );
}

export function ApiBulkSetItemsDefaultOrderDate() {
  return applyDecorators(
    ApiOperation({
      summary: "Set many items' default order date",
      description:
        "Sets or clears (null) the default order date of up to 100 of an open purchase's items, the caller's purchasing groups' only. Each item's unreleased allocations that kept its old default move to the new one, those priced from the supplier's list re-priced on their new day; released items' allocations and allocations with their own order date stay as they are. All in one transaction.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkSetPurchaseItemsDefaultOrderDateDto }),
    ApiResponse({ status: 200, description: 'Default order date set.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "The date is after today at an item's site." }),
    ApiResponse({ status: 403, description: "An item belongs to a purchasing group that is not the caller's." }),
    ApiResponse({ status: 404, description: 'Purchase or an item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open.' }),
  );
}

export function ApiBulkSetItemsNeededBy() {
  return applyDecorators(
    ApiOperation({
      summary: "Set many items' needed-by date",
      description:
        "Sets or clears (null) the needed-by date of up to 100 of an open purchase's items, the caller's purchasing groups' only. Their order-by dates follow it; purchase orders already made keep their delivery dates.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: BulkSetPurchaseItemsNeededByDto }),
    ApiResponse({ status: 200, description: 'Needed-by date set.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: "An item belongs to a purchasing group that is not the caller's." }),
    ApiResponse({ status: 404, description: 'Purchase or an item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open.' }),
  );
}

export function ApiDeleteItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an item', description: 'Removes an item from the purchase.' }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase item ID' }),
    ApiResponse({ status: 200, description: 'Item removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
    ApiResponse({ status: 409, description: 'The purchase is no longer open.' }),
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
        "Asks the supplier for prices on the draft quotation it has for the purchase, else on a new one, one line per item still to allocate that the supplier has no quotation for yet, whatever the sites' sourcing rules allow; the message names the items left out and why. It is priced and posted in the purchasing organization's supplier quotations.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: RequestPurchaseQuotationDto }),
    ApiResponse({ status: 201, description: 'Quotation requested.', type: RequestedPurchaseQuotationResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or supplier not found.' }),
    ApiResponse({
      status: 409,
      description: 'The purchase is not open, or the supplier already has a quotation for these items.',
    }),
  );
}

export function ApiCreateAllocation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Allocate an item',
      description:
        "Sources part of an unreleased item from a supplier enrolled in the purchasing organization, one allocation per supplier. The allocation's order date is the one sent (not after today at the site), else the item's default order date; prices and sourcing rules are read on it, else on the item's needed-by date, else today. Without a unit price the supplier's list price on that day is taken.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreatePurchaseAllocationDto }),
    ApiResponse({ status: 201, description: 'Allocation created.', type: CreatedPurchaseAllocationResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase, item or supplier not found.' }),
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

export function ApiCreateAllocationsFromPreferred() {
  return applyDecorators(
    ApiOperation({
      summary: 'Allocate to preferred suppliers',
      description:
        "Allocates what each item still needs to its site's preferred supplier on the item's needed-by date (today when it has none), in the preferred rule's unit at the price in force there. Items that are released, fully allocated, blocked at their site, without a preferred supplier, already allocated to it, or unpriced where the supplier's invoice does not price them are skipped.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: CreatePurchaseAllocationsFromPreferredDto }),
    ApiResponse({ status: 201, description: 'Allocations created.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The purchase requires quotations, or no item could be allocated.' }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiUpdateAllocation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an allocation',
      description:
        "Changes an allocation's unit, quantity, price, scheme or order date (not after today at the site; null clears it). A new order date re-prices an allocation priced from the supplier's list on its new day unless a unit price is sent.",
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
        "Releases the selected fully allocated items (at most 500). Allocations of suppliers that order on purchase orders join the supplier's open draft PO at each item's site for its purchasing group, in their currency, a new draft being made when none is open; goods received with no order wait for a direct receipt or Receive with Invoice at the site. Refused whole when any item cannot be released — each named in `errors` as `itemIds.<itemId>`. Preview with release-preview first.",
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

export function ApiReleaseAllocations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Release allocations for ordering',
      description:
        "Releases the selected allocations on their own (at most 500), without waiting for their items to be fully allocated. Each allocation of a supplier that orders on purchase orders joins the supplier's open draft PO at its item's site for its purchasing group, in its currency, a new draft being made when none is open; goods received with no order wait for a direct receipt or Receive with Invoice at the site. A released allocation can no longer be changed or removed. Refused whole when any allocation cannot be released — each named in `errors` as `allocationIds.<allocationId>`. Preview with allocations/release-preview first.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: ReleasePurchaseAllocationsDto }),
    ApiResponse({ status: 200, description: 'Allocations released.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'No allocations, an allocation sent twice, or a rate missing for a new draft PO.',
    }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an allocation is not on it.' }),
    ApiResponse({
      status: 409,
      description: 'The purchase is not open or closed for receiving, or an allocation cannot be released.',
    }),
  );
}

export function ApiUnreleaseAllocations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Unrelease allocations',
      description:
        "Takes the selected released allocations back to allocating while nothing of them is past a draft PO: their schedule lines come off the drafts and a draft left empty is deleted; the item's other allocations stay as they are. Refused whole otherwise — each named in `errors` as `allocationIds.<allocationId>`.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: PurchaseAllocationIdsDto }),
    ApiResponse({ status: 200, description: 'Allocations unreleased.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an allocation is not on it.' }),
    ApiResponse({
      status: 409,
      description: 'An allocation is not released, or is on a purchase order past its draft.',
    }),
  );
}

export function ApiFindReleasePreview() {
  return applyDecorators(
    ApiOperation({
      summary: 'Preview releasing items',
      description:
        "Returns, for the selected items, the draft POs the release joins or opens (per site, supplier, purchasing group and currency), the currency pairs that need an exchange rate into a legal entity's currency, the items that wait for a direct receipt and what keeps each item from being released — including suppliers not set up at the legal entity of an item's site. A POST because it carries the item list; it changes nothing.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: PurchaseItemIdsDto }),
    ApiResponse({ status: 200, description: 'Preview retrieved.', type: PurchaseReleasePreviewResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an item is not on it.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open or closed for receiving.' }),
  );
}

export function ApiFindAllocationReleasePreview() {
  return applyDecorators(
    ApiOperation({
      summary: 'Preview releasing allocations',
      description:
        "Returns, for the selected allocations, the draft POs the release joins or opens (per site, supplier, purchasing group and currency), the currency pairs that need an exchange rate into a legal entity's currency, the allocations that wait for a direct receipt and what keeps each allocation from being released (`blockers[].allocationId`). A POST because it carries the allocation list; it changes nothing.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiBody({ type: PurchaseAllocationIdsDto }),
    ApiResponse({ status: 200, description: 'Preview retrieved.', type: PurchaseReleasePreviewResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase not found, or an allocation is not on it.' }),
    ApiResponse({ status: 409, description: 'The purchase is not open or closed for receiving.' }),
  );
}

export function ApiFindSuppliers() {
  return applyDecorators(
    ApiOperation({
      summary: "Summarize a purchase's suppliers",
      description:
        "Returns one row per supplier the purchase's items are allocated to, by name: how many items, what they are sourced at, how much is allocated, on a draft, ordered, received and invoiced in primary units, and the POs scheduling them.",
    }),
    ApiParam({ name: 'id', description: 'Purchase ID' }),
    ApiResponse({ status: 200, description: 'Suppliers retrieved.', type: [PurchaseSupplierSummaryResponseDto] }),
    ApiResponse({ status: 404, description: 'Purchase not found.' }),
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
        'Returns one item as its own page shows it: the item with its site, category and tax class, whether its unit can be split, and what stops it being bought at its site. Its allocations, quotes, documents, progress and site stock each have their own endpoint.',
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
        'Returns one page of the items, each with its site, and how much of each is allocated, ordered, on its way, received and invoiced, filtered by the saved table state (bucket, category, supplier, search).',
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
        'Returns one page of the items the site picked in the saved Add Items table context carries that the purchase does not hold for it yet — each with its stock and levels there, what is already on order (open POs and other Open purchases), the suggested quantity up to its maximum and the units it can be entered in — filtered by the rest of that saved state (stock status, category, search). No site in the context returns an empty page.',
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
      summary: "Get a purchase item's stock at its site",
      description:
        "Returns how the item's site carries it (purchasing status, replenishment and levels) and the stock it holds there by location, valued in the site's legal entity currency; null while the site does not carry it.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({ status: 200, description: 'Site stock retrieved.', type: PurchaseItemSiteStockResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiFindItemOrderMultiples() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the order multiples a supplier sells a purchase item in',
      description:
        "Returns, for every unit the supplier sells the item in, the step it sells that unit in at the item's site; null for any quantity.",
    }),
    ...ITEM_PARAMS,
    ApiResponse({
      status: 200,
      description: 'Order multiples retrieved.',
      type: PurchaseItemOrderMultipleResponseDto,
      isArray: true,
    }),
    ApiResponse({ status: 404, description: 'Purchase or item not found.' }),
  );
}

export function ApiFindSettings() {
  return applyDecorators(
    ApiOperation({
      summary: "The sites' purchasing rules",
      description:
        'Returns every site of the purchasing organization, named, with its purchasing rules, the defaults where none are set.',
    }),
    ApiResponse({ status: 200, description: 'Purchasing rules retrieved.', type: [PurchaseSettingsRowResponseDto] }),
  );
}

export function ApiGetItemListTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchase items across purchases',
      description:
        "Returns one page of the items on the purchasing organization's Open purchases, one row per allocation (an item without one as its own row, supplier null), each with its purchase, site, purchasing group, supplier, how it is bought from, where it stands with its PO numbers, its quantities (also in the item's display unit) and the item's stock at its site — filtered by the saved table state (bucket, supplier, category, search on item name, code or purchase number).",
    }),
    ApiResponse({ status: 200, description: 'Purchase items retrieved.', type: PurchaseItemListTableResponseDto }),
  );
}

export function ApiGetItemSourcingTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List how the purchasing organization's sites source their items",
      description:
        "Returns one page of the items the purchasing organization's sites carry, one row per item and site, each with whether the site buys it only through its sourcing rules, whether the site buys every item that way, how many entries in force and not blocked its sourcing rules hold for it, and the purchasing group buying it — filtered by the saved table state (site, Sourcing Rules Required, purchasing group, search on item name).",
    }),
    ApiResponse({ status: 200, description: 'Item sourcing retrieved.', type: ItemSiteSourcingTableResponseDto }),
  );
}

export function ApiReleaseListedItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Release items across purchases',
      description:
        "Releases the selected fully allocated items (at most 500) of any Open purchases, each purchase's items as one release and all in one transaction. Allocations of suppliers that order on purchase orders join the supplier's open draft PO at each item's site in their currency; goods received with no order wait to be received. Refused whole when any item cannot be released — each named in `errors` as `itemIds.<itemId>`.",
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
        "Puts what the selected allocations (at most 500) still have to order onto their suppliers' open draft PO at each item's site in their currency, a new draft being made when none is open (a foreign-currency one needs its rate). Refused whole when any allocation is not released, is not of a type that orders on purchase orders, has nothing left to order, or its supplier or item cannot be bought — each named in `errors` as `allocationIds.<allocationId>`.",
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

export function ApiSetItemSourcingRulesRequired() {
  return applyDecorators(
    ApiOperation({
      summary: 'Buy an inventory item at a site only through its sourcing rules',
      description:
        "Ties buying the item at one of the purchasing organization's sites to the site's sourcing rules (SAP's sourcing rules " +
        "requirement per material at a plant), or leaves it to the site's own rule.",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiParam({ name: 'siteId', description: "One of the purchasing organization's sites" }),
    ApiBody({ type: SetSourcingRulesRequiredDto }),
    ApiResponse({ status: 200, description: 'Rule set.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The site does not carry the item.' }),
  );
}

export function ApiSetItemPurchasingGroup() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set the purchasing group of an inventory item at a site',
      description:
        "Sets the active purchasing group (buyer desk) that buys the item for one of the purchasing organization's sites (SAP's purchasing group per material at a plant).",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiParam({ name: 'siteId', description: "One of the purchasing organization's sites" }),
    ApiBody({ type: PurchasingGroupChoiceDto }),
    ApiResponse({ status: 200, description: 'Purchasing group set or cleared.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The purchasing group is inactive or does not exist.' }),
    ApiResponse({ status: 404, description: 'The site does not carry the item.' }),
  );
}

export function ApiSetItemPurchasingGroupOnAllSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set the purchasing group of an inventory item at all its sites',
      description:
        'Sets one purchasing group on the item at every site of the purchasing organization that carries it — central buying puts the same desk on every site.',
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiBody({ type: PurchasingGroupChoiceDto }),
    ApiResponse({ status: 200, description: 'Purchasing group set or cleared.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The purchasing group is inactive or does not exist.' }),
    ApiResponse({ status: 409, description: 'No site of the purchasing organization carries the item.' }),
  );
}

export function ApiUpdateSettings() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a site's purchasing rules",
      description:
        "Sets the purchasing rules of one of the purchasing organization's sites: whether it buys only through its sourcing rules, whether a sent purchase order records the supplier items it orders, and the quarantine location receipts wait in when quality check is on. An omitted rule is left as it is.",
    }),
    ApiParam({ name: 'siteId', description: "One of the purchasing organization's sites" }),
    ApiBody({ type: UpdatePurchaseSettingsDto }),
    ApiResponse({ status: 200, description: 'Rules set.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The site is not one of the purchasing organization's, or the quarantine location is not a storage location of it.",
    }),
  );
}
