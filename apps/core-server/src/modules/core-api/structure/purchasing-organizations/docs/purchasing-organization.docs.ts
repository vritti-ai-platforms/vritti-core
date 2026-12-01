import { PurchasingOrganizationDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization.dto';
import { PurchasingOrganizationSiteDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization-site.dto';
import { AddPurchasingOrganizationSiteInternalDto } from '@domain/purchasing-organization/dto/request/add-purchasing-organization-site-internal.dto';
import { CreatePurchasingOrganizationInternalDto } from '@domain/purchasing-organization/dto/request/create-purchasing-organization-internal.dto';
import { ReorderPurchasingOrganizationsInternalDto } from '@domain/purchasing-organization/dto/request/reorder-purchasing-organizations-internal.dto';
import { UpdatePurchasingOrganizationInternalDto } from '@domain/purchasing-organization/dto/request/update-purchasing-organization-internal.dto';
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

export function ApiCreatePurchasingOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create purchasing organization',
      description:
        "Creates a purchasing organization for an organization; the currency defaults to the organization's. Org resolved from the signed x-org-id header.",
    }),
    ApiSignedRequest(),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiBody({ type: CreatePurchasingOrganizationInternalDto }),
    ApiResponse({
      status: 201,
      description: 'Purchasing organization created successfully.',
      type: PurchasingOrganizationDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid input data or validation error.' }),
    ApiResponse({ status: 409, description: 'Duplicate purchasing organization code.' }),
  );
}

export function ApiAddPurchasingOrganizationSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add site to purchasing organization',
      description:
        "Adds a site of any legal entity of the organization. It becomes the site's standard purchasing organization when isStandard is true or the site has none yet; the flag moves from the previous standard one.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiBody({ type: AddPurchasingOrganizationSiteInternalDto }),
    ApiResponse({ status: 201, description: 'Site added successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The site does not belong to the organization.' }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
    ApiResponse({ status: 409, description: 'The site is already in the purchasing organization.' }),
  );
}

export function ApiUpdatePurchasingOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update purchasing organization',
      description: 'Updates the name, code, currency or active status of a purchasing organization.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiBody({ type: UpdatePurchasingOrganizationInternalDto }),
    ApiResponse({
      status: 200,
      description: 'Purchasing organization updated successfully.',
      type: SuccessResponseDto,
    }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
    ApiResponse({ status: 409, description: 'Duplicate purchasing organization code.' }),
  );
}

export function ApiSetPurchasingOrganizationStandard() {
  return applyDecorators(
    ApiOperation({
      summary: 'Make purchasing organization standard for a site',
      description:
        "Makes the purchasing organization the site's standard one, moving the flag from the site's previous standard purchasing organization.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiParam({ name: 'siteId', description: 'Site ID' }),
    ApiResponse({ status: 200, description: 'Standard purchasing organization set.', type: SuccessResponseDto }),
    ApiResponse({
      status: 404,
      description: 'Purchasing organization not found, or the site is not one of its sites.',
    }),
  );
}

export function ApiSetPurchasingOrganizationLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Replace purchasing organization feature locks',
      description:
        'Replaces the purchasing organization feature lock deny-list (restriction within the plan ceiling; out-of-plan locks are inert). Null inherits the full plan.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiBody({ type: SetFeatureLocksInternalDto }),
    ApiResponse({ status: 200, description: 'Feature locks updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
  );
}

export function ApiReorderPurchasingOrganizations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder purchasing organizations',
      description:
        'Reassigns the sort order of the organization purchasing organizations in the given order. Every id must belong to the organization.',
    }),
    ApiSignedRequest(),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiBody({ type: ReorderPurchasingOrganizationsInternalDto }),
    ApiResponse({
      status: 200,
      description: 'Purchasing organizations reordered successfully.',
      type: SuccessResponseDto,
    }),
    ApiResponse({
      status: 400,
      description: 'One or more purchasing organizations do not exist or belong to another organization.',
    }),
  );
}

export function ApiGetPurchasingOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchasing organization',
      description: 'Returns a single purchasing organization with its site count.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiResponse({
      status: 200,
      description: 'Purchasing organization retrieved successfully.',
      type: PurchasingOrganizationDto,
    }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
  );
}

export function ApiListPurchasingOrganizations() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchasing organizations',
      description:
        'Returns every purchasing organization of the organization in display order, each with its site count. Org resolved from the signed x-org-id header.',
    }),
    ApiSignedRequest(),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({
      status: 200,
      description: 'Purchasing organizations retrieved successfully.',
      type: [PurchasingOrganizationDto],
    }),
  );
}

export function ApiSelectPurchasingOrganizations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select purchasing organizations',
      description:
        'Returns the organization purchasing organizations as select options (value=id, label=name, description=code), filtered by search.',
    }),
    ApiSignedRequest(),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({
      status: 200,
      description: 'Purchasing organization options retrieved successfully.',
      type: OrgStructureSelectResponseDto,
    }),
  );
}

export function ApiSelectPurchasingOrganizationPurchasingGroups() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select purchasing groups for a purchasing organization role assignment',
      description:
        "Returns the organization's purchasing groups (commerce, org-wide buyer desks) as select options — value id, label name, description code, ordered by name — to limit a role assignment in the purchasing organization to some groups. Only active groups unless includeInactive=true; `values` resolves the labels of chosen ids.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiResponse({ status: 200, description: 'Purchasing group options retrieved successfully.' }),
    ApiResponse({ status: 400, description: 'A select key the endpoint does not allow.' }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
  );
}

export function ApiListPurchasingOrganizationSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchasing organization sites',
      description:
        "Returns the purchasing organization's sites with their legal entities and whether it is each site's standard purchasing organization.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiResponse({
      status: 200,
      description: 'Sites retrieved successfully.',
      type: [PurchasingOrganizationSiteDto],
    }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
  );
}

export function ApiListPurchasingOrganizationRoleAssignments() {
  return applyDecorators(
    ApiOperation({
      summary: 'List purchasing organization role assignments',
      description:
        'Returns all role assignments directly targeting a purchasing organization with user and role names and the purchasing groups each is limited to.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiResponse({ status: 200, description: 'Role assignments retrieved successfully.' }),
  );
}

export function ApiGetPurchasingOrganizationLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchasing organization feature locks',
      description: 'Returns the stored purchasing organization feature lock deny-list (null = inherit the full plan).',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiResponse({ status: 200, description: 'Feature locks returned successfully.', type: FeatureLocksResponseDto }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
  );
}

export function ApiDeletePurchasingOrganization() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete purchasing organization',
      description:
        'Deletes a purchasing organization and its site assignments. Fails while role assignments target it.',
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiResponse({
      status: 200,
      description: 'Purchasing organization deleted successfully.',
      type: SuccessResponseDto,
    }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
    ApiResponse({ status: 409, description: 'Role assignments target the purchasing organization.' }),
  );
}

export function ApiRemovePurchasingOrganizationSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove site from purchasing organization',
      description:
        "Removes a site. A site's standard purchasing organization cannot be removed while the site belongs to other purchasing organizations — make another one standard first.",
    }),
    ApiSignedRequest(),
    ApiParam({ name: 'id', description: 'Purchasing organization ID' }),
    ApiParam({ name: 'siteId', description: 'Site ID' }),
    ApiResponse({ status: 200, description: 'Site removed successfully.', type: SuccessResponseDto }),
    ApiResponse({
      status: 404,
      description: 'Purchasing organization not found, or the site is not one of its sites.',
    }),
    ApiResponse({ status: 409, description: "The purchasing organization is the site's standard one." }),
  );
}
