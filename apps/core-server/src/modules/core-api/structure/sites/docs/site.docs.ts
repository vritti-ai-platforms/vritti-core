import { SiteDto } from '@domain/site/dto/entity/site.dto';
import { CreateSiteInternalDto } from '@domain/site/dto/request/create-site-internal.dto';
import { ReorderSitesInternalDto } from '@domain/site/dto/request/reorder-sites-internal.dto';
import { UpdateSiteInternalDto } from '@domain/site/dto/request/update-site-internal.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';

export function ApiCreateSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create site',
      description:
        'Creates a new site for an organization. Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiBody({ type: CreateSiteInternalDto }),
    ApiResponse({ status: 201, description: 'Site created successfully.', type: SiteDto }),
    ApiResponse({ status: 400, description: 'Invalid input data or validation error.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiListSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'List sites',
      description:
        'Returns a flat list of all sites for an organization, ordered by sort order. Org resolved from the signed x-org-id header.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({ status: 200, description: 'Sites retrieved successfully.', type: [SiteDto] }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiSelectSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select sites',
      description:
        "The organization's active sites as select options, ordered by sort order. Each option carries its " +
        'legal entity in `additionals.legalEntityId`, so choosing a site also supplies the entity it belongs to.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({ status: 200, description: 'Select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiSelectSiteTypes() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select site types',
      description:
        'The site types this organization actually has, as select options. Read from its own sites rather ' +
        'than from the enum, so a type nobody operates is never offered.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({ status: 200, description: 'Select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiGetSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get site',
      description: 'Returns a single site by ID.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Site ID' }),
    ApiResponse({ status: 200, description: 'Site retrieved successfully.', type: SiteDto }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiUpdateSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update site',
      description: 'Updates a site name, code, type, group, timezone, metadata, links, or active status.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Site ID' }),
    ApiBody({ type: UpdateSiteInternalDto }),
    ApiResponse({ status: 200, description: 'Site updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiReorderSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder sites',
      description:
        'Reassigns sort order for a batch of sites in their new left-to-right order. Every id must belong to the organization. Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiBody({ type: ReorderSitesInternalDto }),
    ApiResponse({ status: 200, description: 'Sites reordered successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'One or more sites do not exist or belong to another organization.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiGetSiteLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get site feature locks',
      description:
        'Returns the stored site feature lock deny-list (null = inherit the full plan). Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Site ID' }),
    ApiResponse({ status: 200, description: 'Feature locks returned successfully.', type: FeatureLocksResponseDto }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiSetSiteLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Replace site feature locks',
      description:
        'Replaces the site feature lock deny-list (restriction within the plan ceiling; out-of-plan locks are inert). Null inherits the full plan. Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Site ID' }),
    ApiBody({ type: SetFeatureLocksInternalDto }),
    ApiResponse({ status: 200, description: 'Feature locks updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiDeleteSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete site',
      description: 'Deletes a site.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Site ID' }),
    ApiResponse({ status: 200, description: 'Site deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}
