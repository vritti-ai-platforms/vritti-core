import { AddOrderItemsDto } from '@commerce/orders/dto/request/add-order-items.dto';
import { AddOrderPackageMaterialDto } from '@commerce/orders/dto/request/add-order-package-material.dto';
import { AddOrderPackageMaterialsDto } from '@commerce/orders/dto/request/add-order-package-materials.dto';
import { CreateDelhiveryOrderShipmentDto } from '@commerce/orders/dto/request/create-delhivery-order-shipment.dto';
import { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import { CreateOrderPackageDto } from '@commerce/orders/dto/request/create-order-package.dto';
import { ORDER_SHIPMENT_DTOS } from '@commerce/orders/dto/request/create-provider-order-shipment.dto';
import { CreateShadowfaxOrderShipmentDto } from '@commerce/orders/dto/request/create-shadowfax-order-shipment.dto';
import { MoveOrderPackageDto } from '@commerce/orders/dto/request/move-order-package.dto';
import { OrderManualPaymentDto } from '@commerce/orders/dto/request/order-manual-payment.dto';
import { PrintOrderLabelsDto } from '@commerce/orders/dto/request/print-order-labels.dto';
import { SealOrderPackageDto } from '@commerce/orders/dto/request/seal-order-package.dto';
import { SetOrderPaymentStatusDto } from '@commerce/orders/dto/request/set-order-payment-status.dto';
import { UndoOrderPackingDto } from '@commerce/orders/dto/request/undo-order-packing.dto';
import { UndoOrderPickListDto } from '@commerce/orders/dto/request/undo-order-pick-list.dto';
import { UpdateOrderChargesDto } from '@commerce/orders/dto/request/update-order-charges.dto';
import { UpdateOrderItemDto } from '@commerce/orders/dto/request/update-order-item.dto';
import { UpdateOrderPackageMaterialDto } from '@commerce/orders/dto/request/update-order-package-material.dto';
import { CreatedOrderItemResponseDto } from '@commerce/orders/dto/response/created-order-item-response.dto';
import { CreatedOrderPackageMaterialResponseDto } from '@commerce/orders/dto/response/created-order-package-material-response.dto';
import { CreatedOrderPackageResponseDto } from '@commerce/orders/dto/response/created-order-package-response.dto';
import { CreatedOrderResponseDto } from '@commerce/orders/dto/response/created-order-response.dto';
import { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import {
  CreatedOrderManualPaymentResponseDto,
  OrderManualPaymentResponseDto,
} from '@commerce/orders/dto/response/order-manual-payment-response.dto';
import { OrderNotPackedTableResponseDto } from '@commerce/orders/dto/response/order-not-packed-table-response.dto';
import {
  OrderShipmentLabelsResponseDto,
  OrderShipmentTrackingResponseDto,
} from '@commerce/orders/dto/response/order-shipment-tracking-response.dto';
import { OrderShipmentResponseDto } from '@commerce/orders/dto/response/order-shipping-response.dto';
import { PackageMaterialCandidateTableResponseDto } from '@commerce/orders/dto/response/package-material-candidate-table-response.dto';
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

const ID = { name: 'id', description: 'Order ID' };
const PACKAGE_ID = { name: 'packageId', description: 'Package ID' };
const MATERIAL_ID = { name: 'materialId', description: 'Package material ID' };
const PACKAGE_ITEM_ID = { name: 'packageItemId', description: 'Package item ID' };
const SHIPMENT_ID = { name: 'shipmentId', description: 'Shipment ID' };
const SHIPMENT_NOT_FOUND = { status: 404, description: 'Order not found, or the shipment is not one of its own.' };
const NOT_FOUND = { status: 404, description: 'Order or package not found.' };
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

export function ApiCreateOrderPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Open a package for an order',
      description:
        'From a packaging type the package takes its size and takes each of its materials out of stock; without one it starts empty, for an item that goes in its own packaging.',
    }),
    ApiParam(ID),
    ApiBody({ type: CreateOrderPackageDto }),
    ApiResponse({ status: 201, description: 'Package created.', type: CreatedOrderPackageResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not being packed, or the packaging type is inactive.' }),
    ApiResponse({ status: 404, description: 'Order or packaging type not found.' }),
    ApiResponse({ status: 409, description: 'Not enough stock of one of the packaging type’s materials.' }),
  );
}

export function ApiDeleteOrderPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a package of an order',
      description:
        'Only an open package holding no items. Its material goes back into stock at the storage location in restockLocationId, or is written off as wasted with wasted=true; send exactly one.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiResponse({ status: 200, description: 'Package deleted.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Neither or both of restockLocationId and wasted were sent, the order is not being packed, the package is sealed or holds items, or the location is not a storage location at the site.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSealOrderPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Seal a package of an order',
      description:
        'Records its weight and size. The package must hold at least one item; one of a packaging type needs all three sizes, one in its own packaging all three or none.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: SealOrderPackageDto }),
    ApiResponse({ status: 200, description: 'Package sealed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The order is not being packed, or the package cannot be sealed as given.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiReopenOrderPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reopen a sealed package of an order',
      description: 'Its weight and size are kept.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiResponse({ status: 200, description: 'Package reopened.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not being packed, or the package is not sealed.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiMoveOrderPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Move a package of an order to another shipping location',
      description:
        'Only once the order is packed and before the courier picks it up. The stock packed in it moves with it; its material stays as it is.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: MoveOrderPackageDto }),
    ApiResponse({ status: 200, description: 'Package moved.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The order is cancelled, not packed or already picked up, the location is not an active shipping location, or the package is already there.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiUndoOrderPickList() {
  return applyDecorators(
    ApiOperation({
      summary: 'Undo the pick list of an order',
      description:
        'Takes the order back to unfulfilled. Its packages are deleted: each package material goes back to the storage location its return names, is written off as wasted when that is null, or goes back to where it came from when not listed. All the stock set aside for the order is freed.',
    }),
    ApiParam(ID),
    ApiBody({ type: UndoOrderPickListDto }),
    ApiResponse({ status: 200, description: 'Pick list undone.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A material return is malformed, or names a location that is not a storage location at the order’s site (`Not A Storage Location`).',
    }),
    ApiResponse({
      status: 404,
      description: 'Order not found, or a material named for return is not in the order’s packages.',
    }),
    ApiResponse({ status: 409, description: 'The order is on hold, or does not stand where this undo starts.' }),
  );
}

export function ApiUndoOrderPacking() {
  return applyDecorators(
    ApiOperation({
      summary: 'Undo the packing of an order',
      description:
        'Reopens packing before the courier picks the order up: the order goes back to packing in progress and its shipment back to not shipped. The packed stock stays in the shipping area (KEEP) or moves to the storage location in locationId (MOVE); with MOVE, clearShippingArea=true also clears the packages’ shipping area.',
    }),
    ApiParam(ID),
    ApiBody({ type: UndoOrderPackingDto }),
    ApiResponse({ status: 200, description: 'Packing reopened.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Stock is MOVE and locationId is missing (`Location Needed`) or not a storage location at the order’s site (`Not A Storage Location`).',
    }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
    ApiResponse({ status: 409, description: 'The order is on hold, or does not stand where this undo starts.' }),
  );
}

export function ApiAddOrderPackageMaterial() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add packaging material to a package',
      description: 'Takes a packaging item out of stock into an open package, adding to the material already there.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: AddOrderPackageMaterialDto }),
    ApiResponse({ status: 201, description: 'Material added.', type: CreatedOrderPackageMaterialResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The order is not being packed, the package is sealed, or the item is not packaging.',
    }),
    ApiResponse(NOT_FOUND),
    ApiResponse({ status: 409, description: 'Not enough stock of the item.' }),
  );
}

export function ApiAddOrderPackageMaterials() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add many packaging materials to a package',
      description:
        'Takes each picked packaging item out of stock into an open package in one go, adding to the material already there (at most 50, each item once). Refused whole when any item cannot be added — each named in `errors` as `items.<index>.quantity` or `items.<index>.inventoryItemId`.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: AddOrderPackageMaterialsDto }),
    ApiResponse({ status: 200, description: 'Materials added.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'No items, more than 50, an item sent twice or a malformed quantity; or the order is not being packed, the package is sealed, an item is not packaging, or a quantity is fractional where the unit is whole.',
    }),
    ApiResponse(NOT_FOUND),
    ApiResponse({ status: 409, description: 'Not enough free stock of one or more items; nothing was added.' }),
  );
}

export function ApiGetPackageMaterialCandidatesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the packaging materials to add to a package',
      description:
        'Returns one page of the organization’s packaging items that are not serial-tracked — each with its free stock at the order’s site and how much of it the package already holds — searched and sorted by the saved table state.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiResponse({ status: 200, description: 'Candidates retrieved.', type: PackageMaterialCandidateTableResponseDto }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiGetOrderNotPackedTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the picks of an order still to pack',
      description:
        'Returns one page of the order’s picks that still have units to pack — each with where it is stored and how much of it is packed and left — in walking order unless the saved table state searches or sorts them.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Picks retrieved.', type: OrderNotPackedTableResponseDto }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
  );
}

export function ApiUpdateOrderPackageMaterial() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change how much material a package uses',
      description:
        'More takes more out of stock; less puts the difference back at the given storage location, or writes it off as wasted when the location is null.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiParam(MATERIAL_ID),
    ApiBody({ type: UpdateOrderPackageMaterialDto }),
    ApiResponse({ status: 200, description: 'Material quantity updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The order is not being packed, the package is sealed, or the location is missing or not a storage location at the site.',
    }),
    ApiResponse({ status: 404, description: 'Order, package or material not found.' }),
    ApiResponse({ status: 409, description: 'Not enough stock of the item.' }),
  );
}

export function ApiRemoveOrderPackageMaterial() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove packaging material from a package',
      description:
        'All of it goes back into stock at the storage location in restockLocationId, or is written off as wasted with wasted=true; send exactly one.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiParam(MATERIAL_ID),
    ApiResponse({ status: 200, description: 'Material removed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Neither or both of restockLocationId and wasted were sent, the order is not being packed, the package is sealed, or the location is not a storage location at the site.',
    }),
    ApiResponse({ status: 404, description: 'Order, package or material not found.' }),
  );
}

export function ApiUnpackOrderPackageItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Take packed stock out of a package',
      description: 'The pick it came from is no longer verified.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiParam(PACKAGE_ITEM_ID),
    ApiResponse({ status: 200, description: 'Item taken out of the package.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not being packed, or the package is sealed.' }),
    ApiResponse({ status: 404, description: 'Order, package or package item not found.' }),
  );
}

export function ApiGetShipmentTracking() {
  return applyDecorators(
    ApiOperation({
      summary: 'Track a shipment of an order at its courier',
      description:
        'Asks the courier where each package stands, records what it says so the order follows, and returns its history per package. When the courier cannot be reached, `live` is false and no package has events. `lastCourierUpdateAt` is when the courier last sent us an update of its own.',
    }),
    ApiParam(ID),
    ApiParam(SHIPMENT_ID),
    ApiResponse({ status: 200, description: 'Tracking retrieved.', type: OrderShipmentTrackingResponseDto }),
    ApiResponse(SHIPMENT_NOT_FOUND),
  );
}

export function ApiCreateShipment() {
  return applyDecorators(
    ApiOperation({
      summary: "Book an order's sealed packages with a courier",
      description:
        "Books the pickup with the courier named in the path. The body is that courier's own: Shadowfax takes the pickup and return types, Delhivery the pickup date, time and contact email.",
    }),
    ApiParam(ID),
    ApiParam({ name: 'provider', description: 'The courier to book with', enum: Object.keys(ORDER_SHIPMENT_DTOS) }),
    ApiExtraModels(CreateShadowfaxOrderShipmentDto, CreateDelhiveryOrderShipmentDto),
    ApiBody({
      schema: {
        oneOf: [
          { $ref: getSchemaPath(CreateShadowfaxOrderShipmentDto) },
          { $ref: getSchemaPath(CreateDelhiveryOrderShipmentDto) },
        ],
      },
    }),
    ApiResponse({ status: 201, description: 'Pickup booked.', type: OrderShipmentResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The body does not fit the courier, the account is not enabled for the site or belongs to another courier, or the courier refused the booking.',
    }),
    ApiResponse({ status: 404, description: 'Order not found.' }),
    ApiResponse({
      status: 409,
      description: 'The order is not packed, is on hold, has unsealed packages, or already has a live shipment.',
    }),
  );
}

export function ApiGetShipmentLabels() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the labels of a shipment of an order',
      description: 'Returns a link to the printable label of each package, by sequence, read from the courier.',
    }),
    ApiParam(ID),
    ApiParam(SHIPMENT_ID),
    ApiResponse({ status: 200, description: 'Labels retrieved.', type: OrderShipmentLabelsResponseDto }),
    ApiResponse({ status: 400, description: 'The courier has no labels for the shipment (`Labels Unavailable`).' }),
    ApiResponse(SHIPMENT_NOT_FOUND),
  );
}

export function ApiGetShipmentLabelFile() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the label file of one package of a shipment',
      description: "Returns the package's printable label as a PDF, read from the courier.",
    }),
    ApiParam(ID),
    ApiParam(SHIPMENT_ID),
    ApiParam({ name: 'sequence', description: "The package's number within the shipment", example: 1 }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'Label file retrieved.' }),
    ApiResponse({ status: 400, description: 'The courier has no label for the package (`Labels Unavailable`).' }),
    ApiResponse(SHIPMENT_NOT_FOUND),
  );
}

export function ApiGetOrderLabelsFile() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the labels of several orders as one file',
      description:
        "Returns one PDF with the label of every package of each order's booked shipment, one page per label at the size the courier made it, in the order the orders were given. A label the courier ran onto a second page is shrunk 5% to fit on one.",
    }),
    ApiBody({ type: PrintOrderLabelsDto }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'Labels file retrieved.' }),
    ApiResponse({
      status: 400,
      description:
        'An order has no booked courier, or its courier gave no label; the detail names those orders (`Labels Unavailable`).',
    }),
  );
}
