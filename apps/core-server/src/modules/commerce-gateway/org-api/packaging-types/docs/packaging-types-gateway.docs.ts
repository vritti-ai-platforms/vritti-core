import { AddPackagingTypeItemDto } from '@commerce/packaging-types/dto/request/add-packaging-type-item.dto';
import { CreatePackagingTypeDto } from '@commerce/packaging-types/dto/request/create-packaging-type.dto';
import { UpdatePackagingTypeDto } from '@commerce/packaging-types/dto/request/update-packaging-type.dto';
import { UpdatePackagingTypeItemDto } from '@commerce/packaging-types/dto/request/update-packaging-type-item.dto';
import { CreatedPackagingTypeItemResponseDto } from '@commerce/packaging-types/dto/response/created-packaging-type-item-response.dto';
import { CreatedPackagingTypeResponseDto } from '@commerce/packaging-types/dto/response/created-packaging-type-response.dto';
import { PackagingTypeResponseDto } from '@commerce/packaging-types/dto/response/packaging-type-response.dto';
import { PackagingTypeTableResponseDto } from '@commerce/packaging-types/dto/response/packaging-type-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const PACKAGING_TYPE_ID = { name: 'id', description: 'Packaging type ID' };
const PACKAGING_TYPE_ITEM_ID = { name: 'itemId', description: 'Packaging type item ID' };

export function ApiFindForTablePackagingTypes() {
  return applyDecorators(
    ApiOperation({
      summary: 'Packaging types table',
      description:
        'Every packaging type of the organization, active and inactive, with how many items one package uses. Items themselves are not loaded. Paging, sorting and filters come from the saved table state. Dimensions are in centimetres.',
    }),
    ApiResponse({ status: 200, type: PackagingTypeTableResponseDto }),
  );
}

export function ApiFindPackagingTypeById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a packaging type', description: 'The packaging type with the items it uses.' }),
    ApiParam(PACKAGING_TYPE_ID),
    ApiResponse({ status: 200, type: PackagingTypeResponseDto }),
    ApiResponse({ status: 404, description: 'Packaging type not found.' }),
  );
}

export function ApiCreatePackagingType() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a packaging type',
      description:
        'A template for one package: its outside size in centimetres and the Packaging inventory items it uses. It holds no stock.',
    }),
    ApiBody({ type: CreatePackagingTypeDto }),
    ApiResponse({ status: 201, description: 'Packaging type created.', type: CreatedPackagingTypeResponseDto }),
    ApiResponse({ status: 400, description: 'A malformed code, a non-positive dimension or more than 3 decimals.' }),
    ApiResponse({ status: 409, description: 'Another packaging type of the organization has the code or the name.' }),
  );
}

export function ApiUpdatePackagingType() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a packaging type', description: 'Only the fields sent change.' }),
    ApiParam(PACKAGING_TYPE_ID),
    ApiBody({ type: UpdatePackagingTypeDto }),
    ApiResponse({ status: 200, description: 'Packaging type updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A malformed code, a non-positive dimension or more than 3 decimals.' }),
    ApiResponse({ status: 404, description: 'Packaging type not found.' }),
    ApiResponse({ status: 409, description: 'Another packaging type of the organization has the code or the name.' }),
  );
}

export function ApiDeletePackagingType() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a packaging type', description: 'Its items are removed with it.' }),
    ApiParam(PACKAGING_TYPE_ID),
    ApiResponse({ status: 200, description: 'Packaging type deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Packaging type not found.' }),
  );
}

export function ApiAddPackagingTypeItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an item to a packaging type',
      description:
        'The item must be an inventory item of type Packaging that is not serial-tracked. Quantity is in its stock unit.',
    }),
    ApiParam(PACKAGING_TYPE_ID),
    ApiBody({ type: AddPackagingTypeItemDto }),
    ApiResponse({ status: 201, description: 'Item added.', type: CreatedPackagingTypeItemResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The item is not a Packaging item, is serial-tracked, or the quantity is not positive.',
    }),
    ApiResponse({ status: 404, description: 'Packaging type or inventory item not found.' }),
    ApiResponse({ status: 409, description: 'The item is already on the packaging type.' }),
  );
}

export function ApiUpdatePackagingTypeItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Change the quantity of a packaging type item' }),
    ApiParam(PACKAGING_TYPE_ID),
    ApiParam(PACKAGING_TYPE_ITEM_ID),
    ApiBody({ type: UpdatePackagingTypeItemDto }),
    ApiResponse({ status: 200, description: 'Item quantity updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A non-positive quantity or more than 3 decimals.' }),
    ApiResponse({ status: 404, description: 'Packaging type item not found.' }),
  );
}

export function ApiRemovePackagingTypeItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an item from a packaging type' }),
    ApiParam(PACKAGING_TYPE_ID),
    ApiParam(PACKAGING_TYPE_ITEM_ID),
    ApiResponse({ status: 200, description: 'Item removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Packaging type item not found.' }),
  );
}
