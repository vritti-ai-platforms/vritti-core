import { LogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/entity/logistics-provider-assignment.dto';
import { CreateLogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/request/create-logistics-provider-assignment.dto';
import { UpdateLogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/request/update-logistics-provider-assignment.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

const ID = ApiParam({ name: 'id', description: 'Logistics provider assignment ID' });
const ORG_HEADERS = [
  ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
  ApiHeader({
    name: 'x-signature',
    description: 'Ed25519 signature of the canonical request (base64)',
    required: true,
  }),
  ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
];
const UNAUTHORIZED = ApiResponse({ status: 401, description: 'Invalid or missing request signature.' });
const NOT_FOUND = ApiResponse({ status: 404, description: 'Logistics provider setting not found.' });

export function ApiListLogisticsProviderAssignmentsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: "List the organization's logistics provider settings",
      description:
        "Every level's own setting: the organization's, its legal entities' and its sites'. A level without a row for a provider follows the next wider one.",
    }),
    ...ORG_HEADERS,
    ApiResponse({ status: 200, description: 'Settings retrieved.', type: [LogisticsProviderAssignmentDto] }),
    UNAUTHORIZED,
  );
}

export function ApiCreateLogisticsProviderAssignmentInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Give a level its own setting for a logistics provider',
      description:
        'Sets the account the organization, a legal entity or a site ships with at one provider, or switches the provider off there. A level has one setting per provider.',
    }),
    ...ORG_HEADERS,
    ApiBody({ type: CreateLogisticsProviderAssignmentDto }),
    ApiResponse({ status: 201, description: 'Setting added.', type: CreateResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid level or account.' }),
    UNAUTHORIZED,
    ApiResponse({ status: 409, description: 'This level already has a setting for the provider.' }),
  );
}

export function ApiUpdateLogisticsProviderAssignmentInternal() {
  return applyDecorators(
    ApiOperation({
      summary: "Change a level's logistics provider setting",
      description: 'Picks another account of the same provider, or switches the provider on or off at the level.',
    }),
    ...ORG_HEADERS,
    ID,
    ApiBody({ type: UpdateLogisticsProviderAssignmentDto }),
    ApiResponse({ status: 200, description: 'Setting updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid account.' }),
    UNAUTHORIZED,
    NOT_FOUND,
  );
}

export function ApiDeleteLogisticsProviderAssignmentInternal() {
  return applyDecorators(
    ApiOperation({
      summary: "Remove a level's logistics provider setting",
      description: 'The level follows the next wider one again.',
    }),
    ...ORG_HEADERS,
    ID,
    ApiResponse({ status: 200, description: 'Setting removed.', type: SuccessResponseDto }),
    UNAUTHORIZED,
    NOT_FOUND,
  );
}
