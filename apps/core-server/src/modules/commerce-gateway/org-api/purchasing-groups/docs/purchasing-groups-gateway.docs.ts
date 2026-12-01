import { CreatePurchasingGroupDto } from '@commerce/purchasing-groups/dto/request/create-purchasing-group.dto';
import { SetPurchasingGroupActiveDto } from '@commerce/purchasing-groups/dto/request/set-purchasing-group-active.dto';
import { UpdatePurchasingGroupDto } from '@commerce/purchasing-groups/dto/request/update-purchasing-group.dto';
import { CreatedPurchasingGroupResponseDto } from '@commerce/purchasing-groups/dto/response/created-purchasing-group-response.dto';
import { PurchasingGroupResponseDto } from '@commerce/purchasing-groups/dto/response/purchasing-group-response.dto';
import { PurchasingGroupTableResponseDto } from '@commerce/purchasing-groups/dto/response/purchasing-group-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiExtraModels, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const PURCHASING_GROUP_ID = { name: 'id', description: 'Purchasing group ID' };

export function ApiCreatePurchasingGroup() {
  return applyDecorators(
    ApiExtraModels(CreatedPurchasingGroupResponseDto),
    ApiOperation({
      summary: 'Create a purchasing group',
      description:
        'A buyer desk of the organization (SAP purchasing group). It is not tied to a purchasing organization: site items, purchases and purchase orders take it, and role assignments in a purchasing organization may limit a user to some groups.',
    }),
    ApiBody({ type: CreatePurchasingGroupDto }),
    ApiResponse({ status: 201, description: 'Purchasing group created; data holds its id and code.' }),
    ApiResponse({ status: 400, description: 'A malformed code or e-mail.' }),
    ApiResponse({ status: 409, description: 'Another purchasing group of the organization has the code.' }),
  );
}

export function ApiUpdatePurchasingGroup() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a purchasing group',
      description: 'Only the fields sent change. Null clears the e-mail or phone.',
    }),
    ApiParam(PURCHASING_GROUP_ID),
    ApiBody({ type: UpdatePurchasingGroupDto }),
    ApiResponse({ status: 200, description: 'Purchasing group updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A malformed code or e-mail.' }),
    ApiResponse({ status: 404, description: 'Purchasing group not found.' }),
    ApiResponse({ status: 409, description: 'Another purchasing group of the organization has the code.' }),
  );
}

export function ApiSetPurchasingGroupActive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Activate or deactivate a purchasing group',
      description:
        'An inactive group stays on what already carries it but cannot be set on anything new. A used group is deactivated instead of deleted.',
    }),
    ApiParam(PURCHASING_GROUP_ID),
    ApiBody({ type: SetPurchasingGroupActiveDto }),
    ApiResponse({ status: 200, description: 'Purchasing group activated or deactivated.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchasing group not found.' }),
  );
}

export function ApiFindPurchasingGroupById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a purchasing group',
      description: 'With how many site items, purchases, purchase items and purchase orders carry it.',
    }),
    ApiParam(PURCHASING_GROUP_ID),
    ApiResponse({ status: 200, type: PurchasingGroupResponseDto }),
    ApiResponse({ status: 404, description: 'Purchasing group not found.' }),
  );
}

export function ApiFindForTablePurchasingGroups() {
  return applyDecorators(
    ApiOperation({
      summary: 'Purchasing groups table',
      description:
        'Every purchasing group of the organization, active and inactive, with what uses each. Paging, sorting and filters (code, name, email, phone, isActive) come from the saved table state; search covers name, code and e-mail.',
    }),
    ApiResponse({ status: 200, type: PurchasingGroupTableResponseDto }),
  );
}

export function ApiDeletePurchasingGroup() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a purchasing group',
      description:
        'Only while nothing uses it; once a site item or a purchasing document carries it, deactivate it instead.',
    }),
    ApiParam(PURCHASING_GROUP_ID),
    ApiResponse({ status: 200, description: 'Purchasing group deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchasing group not found.' }),
    ApiResponse({
      status: 409,
      description: 'Site items, purchases, purchase items or purchase orders carry the group; deactivate it instead.',
    }),
  );
}
