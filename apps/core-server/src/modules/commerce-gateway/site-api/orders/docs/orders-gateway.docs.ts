import { AddOrderItemsDto } from '@commerce/orders/dto/request/add-order-items.dto';
import { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import { OrderManualPaymentDto } from '@commerce/orders/dto/request/order-manual-payment.dto';
import { SetOrderPaymentStatusDto } from '@commerce/orders/dto/request/set-order-payment-status.dto';
import { UpdateOrderChargesDto } from '@commerce/orders/dto/request/update-order-charges.dto';
import { UpdateOrderItemDto } from '@commerce/orders/dto/request/update-order-item.dto';
import { CreatedOrderItemResponseDto } from '@commerce/orders/dto/response/created-order-item-response.dto';
import { CreatedOrderResponseDto } from '@commerce/orders/dto/response/created-order-response.dto';
import { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import {
  CreatedOrderManualPaymentResponseDto,
  OrderManualPaymentResponseDto,
} from '@commerce/orders/dto/response/order-manual-payment-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const ID = { name: 'id', description: 'Order ID' };
const _PACKAGE_ID = { name: 'packageId', description: 'Package ID' };
const _MATERIAL_ID = { name: 'materialId', description: 'Package material ID' };
const _PACKAGE_ITEM_ID = { name: 'packageItemId', description: 'Package item ID' };
const _SHIPMENT_ID = { name: 'shipmentId', description: 'Shipment ID' };
const _SHIPMENT_NOT_FOUND = { status: 404, description: 'Order not found, or the shipment is not one of its own.' };
const _NOT_FOUND = { status: 404, description: 'Order or package not found.' };
const ITEM_ID = { name: 'itemId', description: 'Order item ID' };
const PAYMENT_ID = { name: 'paymentId', description: 'Recorded payment ID' };
const ITEMS_LOCKED = {
  status: 409,
  description:
    'The order was not taken by staff, is no longer unfulfilled, is on hold, or already has stock set aside or packed.',
};

export function ApiCreateOrder() {
  return applyDecorators(
    ApiOperation({
      summary: 'Take an order for a customer',
      description:
        "Opens an unfulfilled order staff take for a saved customer — by phone or message — with no items and nothing paid (UNPAID). The order keeps the customer's display name, the number of the phone picked and, for a DELIVERY order, the address picked (which needs a postal code for the courier), as they are now.",
    }),
    ApiBody({ type: CreateOrderDto }),
    ApiResponse({ status: 201, description: 'Order created.', type: CreatedOrderResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The phone is an email or switched off, the address is switched off or has no postal code, a DELIVERY order has no address, or a pickup order names one.',
    }),
    ApiResponse({
      status: 404,
      description: "The customer was not found, or the phone or address is not one of the customer's.",
    }),
  );
}

export function ApiAddOrderItems() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add items to an order staff placed',
      description:
        "Adds inventory items the site carries in one go (at most 100, each item once), each in its stock unit at the price staff set. Each line is made of the item itself, so stock is set aside, picked and packed for it like any other line once packing starts. The order's totals are worked out again. Refused whole when any item cannot be added — each named in `errors` as `items.<index>.inventoryItemId` or `items.<index>.unitPrice`.",
    }),
    ApiParam(ID),
    ApiBody({ type: AddOrderItemsDto }),
    ApiResponse({ status: 201, description: 'Items added.', type: CreatedOrderItemResponseDto, isArray: true }),
    ApiResponse({
      status: 400,
      description:
        "No items, more than 100, an item sent twice, or a malformed quantity, price or tax rate; or the site does not carry an item, or a price is not in the order's currency. Nothing was added.",
    }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
    ApiResponse({
      status: 409,
      description: `${ITEMS_LOCKED.description} Or every refused item is already on the order; nothing was added.`,
    }),
  );
}

export function ApiCreateOrderManualPayment() {
  return applyDecorators(
    ApiOperation({
      summary: 'Record a payment taken for an order',
      description:
        'A payment staff took outside any gateway — cash, UPI, a bank transfer, a card machine. It does not change the payment status; set that separately.',
    }),
    ApiParam(ID),
    ApiBody({ type: OrderManualPaymentDto }),
    ApiResponse({ status: 201, description: 'Payment recorded.', type: CreatedOrderManualPaymentResponseDto }),
    ApiResponse({ status: 400, description: "The amount is not above zero or not in the order's currency." }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
  );
}

export function ApiUpdateOrderCharges() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set the delivery charge and discount of an order staff placed',
      description: "Only while the order is unfulfilled and not on hold. The order's total is worked out again.",
    }),
    ApiParam(ID),
    ApiBody({ type: UpdateOrderChargesDto }),
    ApiResponse({ status: 200, description: 'Charges updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The discount is more than the order, or an amount is not in its currency.',
    }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
    ApiResponse({
      status: 409,
      description: 'The order was not taken by staff, is no longer unfulfilled, or is on hold.',
    }),
  );
}

export function ApiUpdateOrderItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change a line of an order staff placed',
      description: "Sets its quantity, price and tax rate; the order's totals are worked out again.",
    }),
    ApiParam(ID),
    ApiParam(ITEM_ID),
    ApiBody({ type: UpdateOrderItemDto }),
    ApiResponse({ status: 200, description: 'Line updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: "The price is not in the order's currency, or the discount would exceed the order.",
    }),
    ApiResponse({ status: 404, description: 'Order or line not found.' }),
    ApiResponse(ITEMS_LOCKED),
  );
}

export function ApiUpdateOrderManualPayment() {
  return applyDecorators(
    ApiOperation({ summary: 'Change a payment recorded against an order' }),
    ApiParam(ID),
    ApiParam(PAYMENT_ID),
    ApiBody({ type: OrderManualPaymentDto }),
    ApiResponse({ status: 200, description: 'Payment updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "The amount is not above zero or not in the order's currency." }),
    ApiResponse({ status: 404, description: 'Order or payment not found.' }),
  );
}

export function ApiSetOrderPaymentStatus() {
  return applyDecorators(
    ApiOperation({
      summary: "Set where an order's money stands",
      description:
        'Staff choose it — unpaid, partially paid, paid, cash on delivery or cash on delivery collected — whatever the recorded payments add up to. An order staff placed keeps it through delivery.',
    }),
    ApiParam(ID),
    ApiBody({ type: SetOrderPaymentStatusDto }),
    ApiResponse({ status: 200, description: 'Payment status set.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
    ApiResponse({ status: 409, description: "The order's gateway payment is being refunded." }),
  );
}

export function ApiListOrderManualPayments() {
  return applyDecorators(
    ApiOperation({ summary: 'List the payments recorded against an order', description: 'Latest first.' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OrderManualPaymentResponseDto, isArray: true }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
  );
}

export function ApiRemoveOrderItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a line of an order staff placed',
      description: "The order's totals are worked out again.",
    }),
    ApiParam(ID),
    ApiParam(ITEM_ID),
    ApiResponse({ status: 200, description: 'Line removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The discount would exceed the order without this line.' }),
    ApiResponse({ status: 404, description: 'Order or line not found.' }),
    ApiResponse(ITEMS_LOCKED),
  );
}

export function ApiDeleteOrderManualPayment() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a payment recorded against an order' }),
    ApiParam(ID),
    ApiParam(PAYMENT_ID),
    ApiResponse({ status: 200, description: 'Payment deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Order or payment not found.' }),
  );
}

export function ApiFindOrderCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count an order's items and payments",
      description:
        "One count per tab of the order's pages — its items, its checkout's payments and the payments staff recorded — so each tab can show how many rows it lists.",
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OrderCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
  );
}
