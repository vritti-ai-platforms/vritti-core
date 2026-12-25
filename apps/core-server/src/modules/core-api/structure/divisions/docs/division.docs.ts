import { DivisionDto } from '@domain/organization/dto/entity/division.dto';
import { CreateDivisionInternalDto } from '@domain/organization/dto/request/create-division-internal.dto';
import { SetActiveInternalDto } from '@domain/organization/dto/request/set-active-internal.dto';
import { UpdateDivisionInternalDto } from '@domain/organization/dto/request/update-division-internal.dto';
import { ReorderInternalDto } from '@domain/sales-organization/dto/request/reorder-internal.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgStructureSelectResponseDto } from '../../dto/response/org-structure-select-response.dto';

// The Ed25519 signature headers every internal endpoint requires
function ApiSignedRequest() {
  return applyDecorators(
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

// The organization header naming who the request is for
function ApiOrgHeader() {
  return ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true });
}

export function ApiCreateDivision() {
  return applyDecorators(
    ApiOperation({ summary: 'Create division', description: 'Creates a product line of the organization.' }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiBody({ type: CreateDivisionInternalDto }),
    ApiResponse({ status: 201, description: 'Division created successfully.', type: DivisionDto }),
    ApiResponse({ status: 400, description: 'Invalid input data.' }),
    ApiResponse({ status: 409, description: 'Duplicate division code.' }),
  );
}

export function ApiUpdateDivision() {
  return applyDecorators(
    ApiOperation({ summary: 'Update division', description: 'Updates the name or code of a division.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Division ID' }),
    ApiBody({ type: UpdateDivisionInternalDto }),
    ApiResponse({ status: 200, description: 'Division updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data.' }),
    ApiResponse({ status: 404, description: 'Division not found.' }),
    ApiResponse({ status: 409, description: 'Duplicate division code.' }),
  );
}

export function ApiSetDivisionActive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set division active',
      description: "Marks a division active or inactive; an inactive one can't be picked for new sales areas.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Division ID' }),
    ApiBody({ type: SetActiveInternalDto }),
    ApiResponse({ status: 200, description: 'Status updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Division not found.' }),
  );
}

export function ApiReorderDivisions() {
  return applyDecorators(
    ApiOperation({ summary: 'Reorder divisions', description: "Reorders the organization's divisions." }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiBody({ type: ReorderInternalDto }),
    ApiResponse({ status: 200, description: 'Divisions reordered successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'An unknown division.' }),
  );
}

export function ApiGetDivision() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get division',
      description: 'Returns a division with how many sales organizations sell it.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Division ID' }),
    ApiResponse({ status: 200, description: 'Division retrieved successfully.', type: DivisionDto }),
    ApiResponse({ status: 404, description: 'Division not found.' }),
  );
}

export function ApiListDivisions() {
  return applyDecorators(
    ApiOperation({ summary: 'List divisions', description: "Lists the organization's divisions in display order." }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({ status: 200, description: 'Divisions retrieved successfully.', type: [DivisionDto] }),
  );
}

export function ApiSelectDivisions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select divisions',
      description: "Returns the organization's active divisions as select options.",
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({ status: 200, description: 'Options retrieved successfully.', type: OrgStructureSelectResponseDto }),
    ApiResponse({ status: 400, description: 'A key the select does not offer.' }),
  );
}

export function ApiDeleteDivision() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete division',
      description: 'Deletes a division no sales organization sells.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Division ID' }),
    ApiResponse({ status: 200, description: 'Division deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Division not found.' }),
    ApiResponse({ status: 409, description: 'A sales organization still has it switched on.' }),
  );
}
