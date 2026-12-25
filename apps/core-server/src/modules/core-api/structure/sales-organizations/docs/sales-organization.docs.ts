import { DeliveringSiteDto } from '@domain/sales-organization/dto/entity/delivering-site.dto';
import { SalesAreaDto } from '@domain/sales-organization/dto/entity/sales-area.dto';
import { SalesOrganizationDto } from '@domain/sales-organization/dto/entity/sales-organization.dto';
import { SalesOrganizationChannelDto } from '@domain/sales-organization/dto/entity/sales-organization-channel.dto';
import { SalesOrganizationDivisionDto } from '@domain/sales-organization/dto/entity/sales-organization-division.dto';
import { AddDeliveringSiteInternalDto } from '@domain/sales-organization/dto/request/add-delivering-site-internal.dto';
import { CreateSalesAreaInternalDto } from '@domain/sales-organization/dto/request/create-sales-area-internal.dto';
import { CreateSalesOrganizationInternalDto } from '@domain/sales-organization/dto/request/create-sales-organization-internal.dto';
import { ReorderInternalDto } from '@domain/sales-organization/dto/request/reorder-internal.dto';
import { SetActiveInternalDto } from '@domain/sales-organization/dto/request/set-active-internal.dto';
import { SetSalesOrganizationChannelsInternalDto } from '@domain/sales-organization/dto/request/set-sales-organization-channels-internal.dto';
import { SetSalesOrganizationDivisionsInternalDto } from '@domain/sales-organization/dto/request/set-sales-organization-divisions-internal.dto';
import { UpdateSalesOrganizationInternalDto } from '@domain/sales-organization/dto/request/update-sales-organization-internal.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';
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

export function ApiCreateSalesOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create sales organization',
      description:
        "Creates a sales organization of one of the organization's legal entities; its channels, divisions and sales areas are switched on afterwards. Its legal entity is fixed once created.",
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiBody({ type: CreateSalesOrganizationInternalDto }),
    ApiResponse({ status: 201, description: 'Sales organization created successfully.', type: SalesOrganizationDto }),
    ApiResponse({ status: 400, description: 'Invalid input data or an unknown legal entity.' }),
    ApiResponse({ status: 409, description: 'Duplicate sales organization code.' }),
  );
}

export function ApiUpdateSalesOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update sales organization',
      description: 'Updates the name or code of a sales organization.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiBody({ type: UpdateSalesOrganizationInternalDto }),
    ApiResponse({ status: 200, description: 'Sales organization updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data.' }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
    ApiResponse({ status: 409, description: 'Duplicate sales organization code.' }),
  );
}

export function ApiSetSalesOrganizationDivisions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set sales organization divisions',
      description: 'Replaces the divisions the sales organization sells.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiBody({ type: SetSalesOrganizationDivisionsInternalDto }),
    ApiResponse({ status: 200, description: 'Divisions updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'An unknown division.' }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiSetSalesOrganizationLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set sales organization feature locks',
      description: "Replaces the sales organization's feature lock deny-list; null inherits the full plan.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiBody({ type: SetFeatureLocksInternalDto }),
    ApiResponse({ status: 200, description: 'Feature locks updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiReorderSalesOrganizations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder sales organizations',
      description: "Reorders the organization's sales organizations.",
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiBody({ type: ReorderInternalDto }),
    ApiResponse({ status: 200, description: 'Sales organizations reordered successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'An unknown sales organization.' }),
  );
}

export function ApiGetSalesOrganization() {
  return applyDecorators(
    ApiOperation({ summary: 'Get sales organization', description: 'Returns a sales organization with its counts.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Sales organization retrieved successfully.', type: SalesOrganizationDto }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiListSalesOrganizations() {
  return applyDecorators(
    ApiOperation({ summary: 'List sales organizations', description: "Lists the organization's sales organizations." }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({
      status: 200,
      description: 'Sales organizations retrieved successfully.',
      type: [SalesOrganizationDto],
    }),
  );
}

export function ApiSelectSalesOrganizations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select sales organizations',
      description: 'Returns sales organizations as select options, optionally of one legal entity.',
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({ status: 200, description: 'Options retrieved successfully.', type: OrgStructureSelectResponseDto }),
    ApiResponse({ status: 400, description: 'A key the select does not offer.' }),
  );
}

export function ApiListSalesOrganizationDivisions() {
  return applyDecorators(
    ApiOperation({ summary: 'List sales organization divisions', description: 'Lists the divisions it sells.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({
      status: 200,
      description: 'Divisions retrieved successfully.',
      type: [SalesOrganizationDivisionDto],
    }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiListSalesOrganizationRoleAssignments() {
  return applyDecorators(
    ApiOperation({
      summary: 'List sales organization role assignments',
      description: 'Lists the role assignments targeting a sales organization, with user and role names.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Role assignments retrieved successfully.' }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiGetSalesOrganizationLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get sales organization feature locks',
      description: "Returns the sales organization's stored feature lock deny-list.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Feature locks retrieved successfully.', type: FeatureLocksResponseDto }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiDeleteSalesOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete sales organization',
      description:
        'Deletes a sales organization no role assignment targets, no site supplies other sites through and commerce holds nothing of; its sales areas, channels and delivering sites go with it.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Sales organization deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
    ApiResponse({
      status: 409,
      description: 'Role assignments, sites supplying through it or commerce records still hold it.',
    }),
  );
}

export function ApiCreateSalesArea() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create sales area',
      description:
        'Creates a sales area of a sales organization: one of the channels it sells through with one of the divisions it sells, once only.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiBody({ type: CreateSalesAreaInternalDto }),
    ApiResponse({ status: 201, description: 'Sales area created successfully.', type: SalesAreaDto }),
    ApiResponse({ status: 400, description: 'A channel or division the sales organization has not switched on.' }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
    ApiResponse({ status: 409, description: 'The sales organization already has this channel and division.' }),
  );
}

export function ApiAddDeliveringSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add delivering site',
      description:
        "Allows a site of any legal entity of the organization to ship for one of the sales organization's channels, once the sales organization's legal entity holds a tax registration in the site's region.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiParam({ name: 'channelId', description: 'Distribution channel ID' }),
    ApiBody({ type: AddDeliveringSiteInternalDto }),
    ApiResponse({ status: 201, description: 'Site added successfully.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'An unknown site, a channel not switched on, or no registration in the site’s region.',
    }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
    ApiResponse({ status: 409, description: 'The site already ships for this channel.' }),
  );
}

export function ApiSetSalesOrganizationActive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set sales organization active',
      description: 'Marks a sales organization active or inactive.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiBody({ type: SetActiveInternalDto }),
    ApiResponse({ status: 200, description: 'Status updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiSetSalesAreaActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Set sales area active', description: 'Marks a sales area active or inactive.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiParam({ name: 'areaId', description: 'Sales area ID' }),
    ApiBody({ type: SetActiveInternalDto }),
    ApiResponse({ status: 200, description: 'Status updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Sales organization or sales area not found.' }),
  );
}

export function ApiSetSalesOrganizationChannels() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set sales organization channels',
      description:
        'Replaces the channels the sales organization sells through; a channel with sales areas or delivering sites stays.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiBody({ type: SetSalesOrganizationChannelsInternalDto }),
    ApiResponse({ status: 200, description: 'Channels updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'An unknown channel.' }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
    ApiResponse({ status: 409, description: 'A channel to drop still has sales areas or delivering sites.' }),
  );
}

export function ApiGetSalesArea() {
  return applyDecorators(
    ApiOperation({ summary: 'Get sales area', description: 'Returns one sales area of a sales organization.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiParam({ name: 'areaId', description: 'Sales area ID' }),
    ApiResponse({ status: 200, description: 'Sales area retrieved successfully.', type: SalesAreaDto }),
    ApiResponse({ status: 404, description: 'Sales organization or sales area not found.' }),
  );
}

export function ApiSelectSalesAreas() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select sales areas',
      description:
        'Returns active sales areas as select options labelled "sales organization · channel · division", optionally of one legal entity.',
    }),
    ApiSignedRequest(),
    ApiOrgHeader(),
    ApiResponse({ status: 200, description: 'Options retrieved successfully.', type: OrgStructureSelectResponseDto }),
    ApiResponse({ status: 400, description: 'A key the select does not offer.' }),
  );
}

export function ApiListSalesAreas() {
  return applyDecorators(
    ApiOperation({ summary: 'List sales areas', description: "Lists a sales organization's sales areas." }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Sales areas retrieved successfully.', type: [SalesAreaDto] }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiListSalesOrganizationChannels() {
  return applyDecorators(
    ApiOperation({ summary: 'List sales organization channels', description: 'Lists the channels it sells through.' }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Channels retrieved successfully.', type: [SalesOrganizationChannelDto] }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiListDeliveringSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'List delivering sites',
      description: "Lists the sites allowed to ship for the sales organization's channels, by channel.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiResponse({ status: 200, description: 'Sites retrieved successfully.', type: [DeliveringSiteDto] }),
    ApiResponse({ status: 404, description: 'Sales organization not found.' }),
  );
}

export function ApiDeleteSalesArea() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete sales area',
      description: 'Deletes a sales area no site supplies other sites through.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiParam({ name: 'areaId', description: 'Sales area ID' }),
    ApiResponse({ status: 200, description: 'Sales area deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Sales organization or sales area not found.' }),
    ApiResponse({ status: 409, description: 'Sites still supply other sites through the sales area.' }),
  );
}

export function ApiRemoveDeliveringSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove delivering site',
      description: "Stops a site shipping for one of the sales organization's channels.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Sales organization ID' }),
    ApiParam({ name: 'channelId', description: 'Distribution channel ID' }),
    ApiParam({ name: 'siteId', description: 'Site ID' }),
    ApiResponse({ status: 200, description: 'Site removed successfully.', type: SuccessResponseDto }),
    ApiResponse({
      status: 404,
      description: 'Sales organization not found, or the site does not ship for the channel.',
    }),
  );
}
