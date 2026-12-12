import { AddOrderPackageMaterialDto } from '@commerce/orders/dto/request/add-order-package-material.dto';
import { AddOrderPackageMaterialsDto } from '@commerce/orders/dto/request/add-order-package-materials.dto';
import { CreateOrderPackageDto } from '@commerce/orders/dto/request/create-order-package.dto';
import { MoveOrderPackageDto } from '@commerce/orders/dto/request/move-order-package.dto';
import { SealOrderPackageDto } from '@commerce/orders/dto/request/seal-order-package.dto';
import { UpdateOrderPackageMaterialDto } from '@commerce/orders/dto/request/update-order-package-material.dto';
import { CreatedOrderPackageMaterialResponseDto } from '@commerce/orders/dto/response/created-order-package-material-response.dto';
import { CreatedOrderPackageResponseDto } from '@commerce/orders/dto/response/created-order-package-response.dto';
import { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import { OrderNotPackedTableResponseDto } from '@commerce/orders/dto/response/order-not-packed-table-response.dto';
import {
  OrderShipmentLabelsResponseDto,
  OrderShipmentTrackingResponseDto,
} from '@commerce/orders/dto/response/order-shipment-tracking-response.dto';
import { PackageMaterialCandidateTableResponseDto } from '@commerce/orders/dto/response/package-material-candidate-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiProduces, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const ID = { name: 'id', description: 'Order ID' };
const PACKAGE_ID = { name: 'packageId', description: 'Package ID' };
const MATERIAL_ID = { name: 'materialId', description: 'Package material ID' };
const PACKAGE_ITEM_ID = { name: 'packageItemId', description: 'Package item ID' };
const SHIPMENT_ID = { name: 'shipmentId', description: 'Shipment ID' };
const SHIPMENT_NOT_FOUND = { status: 404, description: 'Order not found, or the shipment is not one of its own.' };
const NOT_FOUND = { status: 404, description: 'Order or package not found.' };

export function ApiFindOrderCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count an order's items and payments",
      description: "One count per tab of the order's detail page, so each tab can show how many rows it lists.",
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
