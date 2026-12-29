import { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import { InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import { ReceivePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/receive-purchase-order.dto';
import { PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import { PurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-detail-response.dto';
import { PurchaseOrderItemTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import { PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import { PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import {
  PurchaseOrderCostNotShownResponseDto,
  PurchaseOrderOwnPricesResponseDto,
  PurchaseOrderTransferCostResponseDto,
} from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import { PurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-table-response.dto';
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
      description: "Returns a page of the site's purchase orders using the user's saved table state.",
    }),
    ApiResponse({ status: 200, description: 'Purchase orders retrieved.', type: PurchaseOrderTableResponseDto }),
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
    ApiResponse({ status: 200, description: 'Purchase order retrieved.', type: PurchaseOrderDetailResponseDto }),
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

export function ApiReceive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Receive a purchase order',
      description:
        'Drafts a goods receipt of a confirmed purchase order at the site: a delivery is created behind the receipt with each line at what it still has free to receive, and the purchases its lines are scheduled for move on. Post the receipt from Goods Receipts.',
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
