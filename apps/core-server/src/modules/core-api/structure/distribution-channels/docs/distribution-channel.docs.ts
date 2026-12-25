import { DistributionChannelDto } from '@domain/organization/dto/entity/distribution-channel.dto';
import { CreateDistributionChannelInternalDto } from '@domain/organization/dto/request/create-distribution-channel-internal.dto';
import { SetActiveInternalDto } from '@domain/organization/dto/request/set-active-internal.dto';
import { UpdateDistributionChannelInternalDto } from '@domain/organization/dto/request/update-distribution-channel-internal.dto';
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

export function ApiCreateDistributionChannel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create channel',
      description: "Creates one of the organization's ways of selling (wholesale, retail, online).",
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiBody({ type: CreateDistributionChannelInternalDto }),
    ApiResponse({ status: 201, description: 'Channel created successfully.', type: DistributionChannelDto }),
    ApiResponse({ status: 400, description: 'Invalid input data.' }),
    ApiResponse({ status: 409, description: 'Duplicate channel code.' }),
  );
}

export function ApiUpdateDistributionChannel() {
  return applyDecorators(
    ApiOperation({ summary: 'Update channel', description: 'Updates the name or code of a channel.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Channel ID' }),
    ApiBody({ type: UpdateDistributionChannelInternalDto }),
    ApiResponse({ status: 200, description: 'Channel updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data.' }),
    ApiResponse({ status: 404, description: 'Channel not found.' }),
    ApiResponse({ status: 409, description: 'Duplicate channel code.' }),
  );
}

export function ApiSetDistributionChannelActive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set channel active',
      description: "Marks a channel active or inactive; an inactive one can't be picked for new sales areas.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Channel ID' }),
    ApiBody({ type: SetActiveInternalDto }),
    ApiResponse({ status: 200, description: 'Status updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Channel not found.' }),
  );
}

export function ApiReorderDistributionChannels() {
  return applyDecorators(
    ApiOperation({ summary: 'Reorder channels', description: "Reorders the organization's channels." }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiBody({ type: ReorderInternalDto }),
    ApiResponse({ status: 200, description: 'Channels reordered successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'An unknown channel.' }),
  );
}

export function ApiGetDistributionChannel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get channel',
      description: 'Returns a channel with how many sales organizations sell through it.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Channel ID' }),
    ApiResponse({ status: 200, description: 'Channel retrieved successfully.', type: DistributionChannelDto }),
    ApiResponse({ status: 404, description: 'Channel not found.' }),
  );
}

export function ApiListDistributionChannels() {
  return applyDecorators(
    ApiOperation({ summary: 'List channels', description: "Lists the organization's channels in display order." }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({ status: 200, description: 'Channels retrieved successfully.', type: [DistributionChannelDto] }),
  );
}

export function ApiSelectDistributionChannels() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select channels',
      description: "Returns the organization's active channels as select options.",
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({ status: 200, description: 'Options retrieved successfully.', type: OrgStructureSelectResponseDto }),
    ApiResponse({ status: 400, description: 'A key the select does not offer.' }),
  );
}

export function ApiDeleteDistributionChannel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete channel',
      description: 'Deletes a channel no sales organization sells through.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Channel ID' }),
    ApiResponse({ status: 200, description: 'Channel deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Channel not found.' }),
    ApiResponse({ status: 409, description: 'A sales organization still has it switched on.' }),
  );
}
