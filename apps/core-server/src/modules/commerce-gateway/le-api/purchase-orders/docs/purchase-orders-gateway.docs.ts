import { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import { InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import { AddPurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/add-purchase-order-item.dto';
import { ChangePurchaseOrderExchangeRateDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import { ChangePurchaseOrderSupplierDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import { LeCreatePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/le-create-purchase-order.dto';
import {
  AddPurchaseOrderDeliveryCostDto,
  SetDeliveryCostReceiptPayeeDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '@commerce/purchase-orders/dto/request/purchase-order-delivery-cost.dto';
import { ReceivePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/receive-purchase-order.dto';
import { RejectPurchaseOrderDto } from '@commerce/purchase-orders/dto/request/reject-purchase-order.dto';
import { SendPurchaseOrderEmailDto } from '@commerce/purchase-orders/dto/request/send-purchase-order-email.dto';
import { SetPurchaseOrderConversionRateDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import { SetPurchaseOrderItemControlsDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-item-controls.dto';
import { SetPurchaseOrderSupplierContactDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-supplier-contact.dto';
import { UpdatePurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-item.dto';
import { UpdatePurchaseOrderNotesDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-notes.dto';
import { UpdatePurchaseOrderTaxDateDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import { CreatedPurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/created-purchase-order-item-response.dto';
import { LePurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/le-purchase-order-detail-response.dto';
import { LePurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/le-purchase-order-table-response.dto';
import { PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import { PurchaseOrderItemDefaultsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-defaults-response.dto';
import { PurchaseOrderItemTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import { PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import { PurchaseOrderResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import { PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import {
  PurchaseOrderCostNotShownResponseDto,
  PurchaseOrderOwnPricesResponseDto,
  PurchaseOrderTransferCostResponseDto,
} from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import { PurchaseOrderBillingSummaryResponseDto } from '@commerce/supplier-billing/dto/response/purchase-order-billing-summary-response.dto';
import { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchase orders',
      description:
        "Returns a page of the purchase orders of the legal entity's sites with site names, using the user's saved table state; the sites picked in the table's context bar (`filters.context`) narrow it.",
    }),
    ApiResponse({ status: 200, description: 'Purchase orders retrieved.', type: LePurchaseOrderTableResponseDto }),
  );
}

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a purchase order',
      description:
        "Creates a draft purchase order at one of the legal entity's sites in one of the supplier's currencies; the exchange rate into the legal entity's currency is required only when the two differ.",
    }),
    ApiBody({ type: LeCreatePurchaseOrderDto }),
    ApiResponse({ status: 201, description: 'Purchase order created.', type: PurchaseOrderResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The supplier is not purchasable at the site, or does not trade in the currency.',
    }),
    ApiResponse({ status: 404, description: 'Supplier is not enrolled for this site.' }),
    ApiResponse({ status: 422, description: 'The exchange rate is missing for a foreign-currency order.' }),
  );
}

export function ApiDownloadPdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a purchase order PDF',
      description: "Streams the purchase order as an A4 PDF headed with its site's name.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchase order',
      description:
        'Returns the purchase order header with whether a goods receipt of it is posted, its approval history with names, and whether the user may approve or reject it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order retrieved.', type: LePurchaseOrderDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiFindItemIds() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the inventory items on a purchase order',
      description: 'Returns the ids of the inventory items the purchase order orders.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Inventory item ids retrieved.', type: [String] }),
  );
}

export function ApiFindItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the lines of a purchase order',
      description:
        "Returns a page of the order's lines with their received, rejected, invoiced, returned and cancelled counters and what is open to receive and to invoice, using the user's saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({
      status: 200,
      description: 'Purchase order lines retrieved.',
      type: PurchaseOrderItemTableResponseDto,
    }),
  );
}

export function ApiFindGoodsReceiptTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the goods receipts of a purchase order',
      description:
        "Returns a page of the goods receipts counted against the order, using the user's saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Goods receipts retrieved.', type: GoodsReceiptTableResponseDto }),
  );
}

export function ApiFindInboundDeliveryTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the inbound deliveries of a purchase order',
      description:
        "Returns a page of the inbound deliveries carrying a line of the order, using the user's saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Inbound deliveries retrieved.', type: InboundDeliveryTableResponseDto }),
  );
}

export function ApiFindProblems() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the problems on a purchase order',
      description:
        "Returns the flags raised on the order's goods receipts (over-received, short expiry, rejected) and the open holds on the live supplier invoice lines on it, grouped by order line. Receipt flags are information only; a hold that blocks payment can be released from its invoice.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Problems retrieved.', type: PurchaseOrderProblemsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiFindSupplyCost() {
  return applyDecorators(
    ApiOperation({
      summary: "Get what a purchase order's goods cost the supplying site",
      description:
        "For an order to one of our own sites that no invoice follows, returns what that site values each line at today, with the total; the goods still move at the cost on the day they ship. Says so instead when the order's own prices stand, or when the workspace may not read the cost.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiExtraModels(
      PurchaseOrderOwnPricesResponseDto,
      PurchaseOrderCostNotShownResponseDto,
      PurchaseOrderTransferCostResponseDto,
    ),
    ApiResponse({
      status: 200,
      description: 'Supply cost retrieved.',
      schema: {
        oneOf: [
          { $ref: getSchemaPath(PurchaseOrderOwnPricesResponseDto) },
          { $ref: getSchemaPath(PurchaseOrderCostNotShownResponseDto) },
          { $ref: getSchemaPath(PurchaseOrderTransferCostResponseDto) },
        ],
      },
    }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiFindPurchaseOrderCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a purchase order's lines, deliveries, receipts and invoices",
      description:
        "One count per tab of the order's detail page — its lines and the inbound deliveries, goods receipts and supplier invoices with a line on it — so each tab can show how many rows it lists.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: PurchaseOrderCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiAddItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a line to a purchase order',
      description:
        "Orders one of the supplier's items set up at the order's site; a price in another of the supplier's currencies is converted at the order's rate for it. The line follows the order's tax date, and its expected delivery defaults to the order date plus the item's lead time at the site.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: AddPurchaseOrderItemDto }),
    ApiResponse({ status: 201, description: 'Line added.', type: CreatedPurchaseOrderItemResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The lines are locked, the item has no stock levels set at the order's site, or the delivery is before the order date.",
    }),
    ApiResponse({
      status: 409,
      description: 'The item is already ordered in the same unit at the same price and scheme (Already Ordered).',
    }),
  );
}

export function ApiUpdateItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a purchase order line',
      description:
        "Changes the item, quantity, price, scheme, expected delivery or tax date of a line until a goods receipt of the order is posted. The expected delivery is the line's own and stays editable; the tax date is locked once a posted receipt or a posted invoice counts the line.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase order line ID' }),
    ApiBody({ type: UpdatePurchaseOrderItemDto }),
    ApiResponse({ status: 200, description: 'Line updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The lines are locked, the item has no stock levels set at the order's site, the delivery is before the order date, or the tax date is locked or both set and followed.",
    }),
    ApiResponse({ status: 404, description: 'Purchase order line not found.' }),
    ApiResponse({
      status: 409,
      description:
        "The line orders purchases' allocations, so its quantity is the sum of their schedule lines (Quantity From Purchases); or it has several schedule lines, so its delivery date is their earliest (Several Delivery Dates).",
    }),
  );
}

export function ApiSetItemControls() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change how a purchase order line is delivered and invoiced',
      description:
        'Sets how far the delivery of the line may stray from what is ordered, whether more of it or more invoices of it are expected, and what its supplier invoice is matched to. Fields left out stay as they are.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase order line ID' }),
    ApiBody({ type: SetPurchaseOrderItemControlsDto }),
    ApiResponse({ status: 200, description: 'Delivery and invoice controls updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is to one of our own sites, whose lines keep no controls.' }),
    ApiResponse({ status: 404, description: 'Purchase order line not found.' }),
    ApiResponse({
      status: 409,
      description: 'The order is cancelled, or not sent yet and its delivery or invoices are completed.',
    }),
  );
}

export function ApiRemoveItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a purchase order line',
      description:
        "Removes a line no goods receipt counts goods against, with its schedule lines; the purchases' allocations they ordered are ready to order again.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase order line ID' }),
    ApiResponse({ status: 200, description: 'Line removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The lines are locked or a goods receipt counts goods against the line.' }),
    ApiResponse({ status: 404, description: 'Purchase order line not found.' }),
  );
}

export function ApiUpdateNotes() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update purchase order notes',
      description: 'Replaces the notes on the purchase order.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: UpdatePurchaseOrderNotesDto }),
    ApiResponse({ status: 200, description: 'Notes updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiUpdateTaxDate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change the tax date of a purchase order',
      description:
        'Sets the date tax is determined on while the order is a draft, sent or confirmed and none of its receipts is posted, and moves every line that follows it in the same transaction. Lines with their own tax date keep it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: UpdatePurchaseOrderTaxDateDto }),
    ApiResponse({ status: 200, description: 'Tax date updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The order is past confirmation or has a posted receipt, or a following line is counted by a posted receipt or a posted invoice.',
    }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiChangeSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change the supplier of a purchase order',
      description:
        "Moves a draft order without lines to another supplier and to the payment term of its enrollment at the order's site; a currency the new supplier does not trade in becomes its default, with the exchange rate resolved again.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: ChangePurchaseOrderSupplierDto }),
    ApiResponse({ status: 200, description: 'Supplier changed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not a draft, has lines or has a posted goods receipt.' }),
    ApiResponse({ status: 422, description: 'The exchange rate is missing for the new currency.' }),
    ApiResponse({
      status: 409,
      description:
        "The new supplier already has a draft at the order's site in its currency (Draft Already Open), or the order has lines ordering purchases' allocations.",
    }),
  );
}

export function ApiChangeExchangeRate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change the exchange rate of a purchase order',
      description:
        "Changes how much 1 unit of a foreign-currency order's currency is in the legal entity's, until a goods receipt of it is posted.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: ChangePurchaseOrderExchangeRateDto }),
    ApiResponse({ status: 200, description: 'Exchange rate changed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: "The order is in the legal entity's own currency or a goods receipt of it is posted.",
    }),
  );
}

export function ApiSetConversionRate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set a conversion rate on a purchase order',
      description:
        "Records how much 1 unit of another of the supplier's currencies is in the order's, converting the lines priced in it again.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: SetPurchaseOrderConversionRateDto }),
    ApiResponse({ status: 200, description: 'Conversion rate set.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "The currency is the order's own or not one of the supplier's." }),
  );
}

export function ApiSetSupplierContact() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a draft purchase order's supplier contact",
      description:
        "Changes the draft order's supplier contact: the order contact (an active contact person of the supplier company, by party ID), the email and phone (the supplier company's or the order contact's) and the address (one of the supplier company's active addresses). A field left out keeps its current value, null clears it and an ID sets it. The order keeps the text of each as sent.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: SetPurchaseOrderSupplierContactDto }),
    ApiResponse({ status: 200, description: 'Supplier contact set.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The order is not a draft, or a contact, email, phone or address is not one of the supplier's active ones.",
    }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiReceive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Receive a purchase order',
      description:
        "Drafts a goods receipt of a confirmed purchase order at the order's site: a delivery is created behind the receipt with each line at what it still has free to receive, and the purchases its lines are scheduled for move on. Post the receipt from Goods Receipts.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: ReceivePurchaseOrderDto }),
    ApiResponse({ status: 201, description: 'Draft goods receipt created.', type: CreatedGoodsReceiptResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The order is not confirmed, the supplier is no longer purchasable at the site, or no line has quantity left to receive.',
    }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiCompleteDelivery() {
  return applyDecorators(
    ApiOperation({
      summary: 'Mark a purchase order delivery completed',
      description:
        'Marks a confirmed order delivery completed. To an outside supplier every line expects no more goods, though what still comes can be received; to one of our own sites every line cancels what is still open to receive.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order delivery completed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not confirmed.' }),
  );
}

export function ApiConfirmPurchaseOrder() {
  return applyDecorators(
    ApiOperation({ summary: 'Confirm a purchase order', description: 'Confirms an order that was sent.' }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order confirmed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order cannot be confirmed from its current status.' }),
  );
}

export function ApiCancelPurchaseOrder() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a purchase order',
      description: 'Cancels an order that is not delivery completed, while nothing is received against it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order cannot be cancelled once anything is received.' }),
  );
}

export function ApiSendEmail() {
  return applyDecorators(
    ApiOperation({
      summary: 'Email a purchase order',
      description:
        "Emails the order with its PDF to the given address, else the order's own email, else the supplier's. A draft or approved order is sent first; a draft that needs approval is not emailed until it is approved and sent.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: SendPurchaseOrderEmailDto }),
    ApiResponse({
      status: 200,
      description: 'Purchase order emailed, or left waiting for approval.',
      type: SuccessResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        'The draft has no priced lines, the order is waiting for approval, or there is no recipient address.',
    }),
  );
}

export function ApiSend() {
  return applyDecorators(
    ApiOperation({
      summary: 'Send a purchase order',
      description:
        "Sends a draft with priced lines, after checking every line is set up for the supplier where the site's rules require it. When the supplier's enrollment at the site asks for approval (no threshold, another currency than the legal entity's, or a total at or above the threshold) the order waits for approval instead. An approved order is sent as it was approved.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order sent or waiting for approval.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The draft has no priced lines, a line is not set up for the supplier, or the supplier is not purchasable.',
    }),
    ApiResponse({ status: 409, description: 'The order is neither a draft nor approved.' }),
  );
}

export function ApiApprove() {
  return applyDecorators(
    ApiOperation({
      summary: 'Approve a purchase order',
      description:
        "Approves an order waiting for approval so it can be sent. Only the approvers on the supplier's enrollment at the site may approve it, and not the user who asked to send it.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order approved.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The user is not an approver, or asked to send the order.' }),
    ApiResponse({ status: 409, description: 'The order is not waiting for approval.' }),
  );
}

export function ApiReject() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reject a purchase order',
      description:
        "Sends an order waiting for approval back to draft with the reason. Only the approvers on the supplier's enrollment at the site may reject it.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: RejectPurchaseOrderDto }),
    ApiResponse({ status: 200, description: 'Purchase order rejected back to draft.', type: SuccessResponseDto }),
    ApiResponse({ status: 403, description: 'The user is not an approver.' }),
    ApiResponse({ status: 409, description: 'The order is not waiting for approval.' }),
  );
}

export function ApiBackToDraft() {
  return applyDecorators(
    ApiOperation({
      summary: 'Move an approved purchase order back to draft',
      description: 'Drops the approval so the order can be changed; it needs sending (and approving) again.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order moved back to draft.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The order is not approved.' }),
  );
}

export function ApiDelete() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a purchase order',
      description: 'Deletes a draft purchase order.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Purchase order deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not a draft.' }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiFindForTablePurchaseOrderBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the invoices for a purchase order',
      description:
        "Returns a page of the invoices with a line invoicing the order, with their open hold counts, using the user's saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoices retrieved.', type: SupplierBillingTableResponseDto }),
  );
}

export function ApiFindPurchaseOrderBillingSummary() {
  return applyDecorators(
    ApiOperation({
      summary: "Summarize a purchase order's invoices",
      description:
        "Counts the live invoices with a line on the order and the held ones, and the invoiced quantity posted against the order's lines as a share of what is due.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Summary retrieved.', type: PurchaseOrderBillingSummaryResponseDto }),
  );
}

export function ApiFindItemDefaults() {
  return applyDecorators(
    ApiOperation({
      summary: 'What a new line of an item starts with',
      description:
        "Returns the supplier's unit for the item at the purchase order's site (unless one is given), the item's current " +
        "MRP in that unit (unless one is given), the price in force there for the supplier's item in that unit and MRP with " +
        'its scheme, and the delivery its lead time gives; each empty ' +
        'where the supplier has nothing set up.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, description: 'Defaults retrieved.', type: PurchaseOrderItemDefaultsResponseDto }),
  );
}

const SCHEDULE_LINE_PARAMS = [
  ApiParam({ name: 'id', description: 'Purchase order ID' }),
  ApiParam({ name: 'itemId', description: 'Purchase order line ID' }),
  ApiParam({ name: 'scheduleLineId', description: 'Schedule line ID' }),
];

export function ApiCancelScheduleLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a schedule line',
      description:
        "Cancels what a schedule line of an order to one of our own sites, past its draft, still has open, so its purchase's allocation is ready to order again; an order left with nothing open is cancelled or marked delivery completed.",
    }),
    ...SCHEDULE_LINE_PARAMS,
    ApiResponse({ status: 200, description: 'Schedule line cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Schedule line not found on the purchase order line.' }),
    ApiResponse({
      status: 409,
      description:
        'The order is a draft or to an outside supplier, whose delivery is marked completed instead, or nothing is open on the schedule line.',
    }),
  );
}

export function ApiFindScheduleLines() {
  return applyDecorators(
    ApiOperation({
      summary: "List a purchase order line's schedule lines",
      description:
        "Returns the line's schedule lines, earliest delivery date first, each with the purchase it orders for and what of the line's receipts and invoices fill it (earliest first; free goods and over-delivery stay on the line).",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'itemId', description: 'Purchase order line ID' }),
    ApiResponse({
      status: 200,
      description: 'Schedule lines retrieved.',
      type: [PurchaseOrderScheduleLineResponseDto],
    }),
    ApiResponse({ status: 404, description: 'Purchase order or line not found.' }),
  );
}

export function ApiRemoveScheduleLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a schedule line',
      description:
        "Takes a schedule line off a draft order, so its purchase's allocation is ready to order again: the line follows what is left on it, a line left without schedule lines goes and a draft left without lines is deleted.",
    }),
    ...SCHEDULE_LINE_PARAMS,
    ApiResponse({ status: 200, description: 'Schedule line removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Schedule line not found on the purchase order line.' }),
    ApiResponse({ status: 409, description: 'The order is no longer a draft.' }),
  );
}

export function ApiAddDeliveryCost() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a delivery cost to a purchase order',
      description:
        "Adds freight, insurance or customs to the order, for all its lines or for one: a fixed amount on each line or once for the whole order, an amount per quantity of a unit, per gross weight, per net weight or per volume, or a percentage of the goods. Allowed while the order's lines can change. An order to one of our own sites carries no delivery costs.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiBody({ type: AddPurchaseOrderDeliveryCostDto }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'What was entered does not fit how the cost is charged, or the order is locked.',
    }),
    ApiResponse({ status: 409, description: 'The order already has this cost charged this way.' }),
  );
}

export function ApiUpdateDeliveryCost() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change a delivery cost of a purchase order',
      description:
        "Changes how the cost is charged or who is paid it. A cost copied from the supplier's terms stops following them once changed.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'costId', description: 'Delivery cost ID' }),
    ApiBody({ type: UpdatePurchaseOrderDeliveryCostDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'What was entered does not fit how the cost is charged, or the order is locked.',
    }),
    ApiResponse({ status: 404, description: 'Delivery cost not found on the order.' }),
  );
}

export function ApiWorkOutDeliveryCostsAgain() {
  return applyDecorators(
    ApiOperation({
      summary: 'Work the delivery costs out again',
      description:
        'Works out every delivery cost of an order that is still being changed from what its items weigh, fill and convert to now. Used after a weight, volume or conversion an item was missing has been added.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchase order not found.' }),
  );
}

export function ApiSetDeliveryCostReceiptPayee() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change who is paid a received delivery cost',
      description:
        'Names another supplier as who is paid what a goods receipt took of a delivery cost, while no invoice has settled any of it.',
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'receiptId', description: 'ID of what the goods receipt took of the cost' }),
    ApiBody({ type: SetDeliveryCostReceiptPayeeDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'An invoice has already settled part of it.' }),
  );
}

export function ApiFindDeliveryCosts() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a purchase order's delivery costs",
      description:
        "Returns the order's goods, freight, insurance and customs totals and each delivery cost with what every line takes of it, what goods receipts have taken and what invoices have settled.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiResponse({ status: 200, type: PurchaseOrderDeliveryCostsResponseDto }),
  );
}

export function ApiRemoveDeliveryCost() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a delivery cost from a purchase order',
      description: "Removes the cost while the order's lines can change.",
    }),
    ApiParam({ name: 'id', description: 'Purchase order ID' }),
    ApiParam({ name: 'costId', description: 'Delivery cost ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Delivery cost not found on the order.' }),
  );
}
