import { AddOrderPackageMaterialDto } from '@commerce/orders/dto/request/add-order-package-material.dto';
import { CreateOrderPackageDto } from '@commerce/orders/dto/request/create-order-package.dto';
import { MoveOrderPackageDto } from '@commerce/orders/dto/request/move-order-package.dto';
import { SealOrderPackageDto } from '@commerce/orders/dto/request/seal-order-package.dto';
import { UpdateOrderPackageMaterialDto } from '@commerce/orders/dto/request/update-order-package-material.dto';
import { CreatedOrderPackageMaterialResponseDto } from '@commerce/orders/dto/response/created-order-package-material-response.dto';
import { CreatedOrderPackageResponseDto } from '@commerce/orders/dto/response/created-order-package-response.dto';
import { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const ID = { name: 'id', description: 'Order ID' };
const PACKAGE_ID = { name: 'packageId', description: 'Package ID' };
const MATERIAL_ID = { name: 'materialId', description: 'Package material ID' };
const PACKAGE_ITEM_ID = { name: 'packageItemId', description: 'Package item ID' };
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
