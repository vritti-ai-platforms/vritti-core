import { CreateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/create-legal-entity-internal.dto';
import { ReorderLegalEntitiesInternalDto } from '@domain/legal-entity/dto/request/reorder-legal-entities-internal.dto';
import { UpdateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/update-legal-entity-internal.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';
import { OrgStructureSelectResponseDto } from '../../dto/response/org-structure-select-response.dto';
import { EnsureLegalEntityPartiesResponseDto } from '../dto/response/ensure-legal-entity-parties-response.dto';
import { LegalEntityResponseDto } from '../dto/response/legal-entity-response.dto';

export function ApiSelectLegalEntities() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select legal entities',
      description:
        'Returns the organization legal entities as select options (value=id, label=name, description=code), filtered by search and an optional subtree exclusion. Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({
      status: 200,
      description: 'Legal entity options retrieved successfully.',
      type: OrgStructureSelectResponseDto,
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiCreateLegalEntity() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create legal entity',
      description:
        'Creates a new legal entity for an organization and its commerce party, which holds the legal name. Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiBody({ type: CreateLegalEntityInternalDto }),
    ApiResponse({ status: 201, description: 'Legal entity created successfully.', type: LegalEntityResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data or parent legal entity.' }),
    ApiResponse({ status: 409, description: 'Legal entity code already exists in the organization.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiUpdateLegalEntity() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update legal entity',
      description:
        'Updates a legal entity trade name, legal name, code, country, currency, tax regime, fiscal year start, parent, or active status. The trade name, country and legal name are kept in line on its commerce party.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Legal entity ID' }),
    ApiBody({ type: UpdateLegalEntityInternalDto }),
    ApiResponse({ status: 200, description: 'Legal entity updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data or parent legal entity.' }),
    ApiResponse({ status: 404, description: 'Legal entity not found.' }),
    ApiResponse({ status: 409, description: 'Legal entity code already exists in the organization.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiReorderLegalEntities() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder legal entities',
      description:
        'Reassigns sort order for a batch of sibling legal entities in their new left-to-right order. Every id must belong to the organization.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiBody({ type: ReorderLegalEntitiesInternalDto }),
    ApiResponse({ status: 200, description: 'Legal entities reordered successfully.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'One or more legal entities do not exist or belong to another organization.',
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiDeleteLegalEntity() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete legal entity',
      description: 'Deletes a legal entity. Fails if any sites are linked to it or if it has child legal entities.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Legal entity ID' }),
    ApiResponse({ status: 200, description: 'Legal entity deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Legal entity not found.' }),
    ApiResponse({ status: 409, description: 'Legal entity is linked to sites or has child legal entities.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiGetLegalEntityLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get legal entity feature locks',
      description:
        'Returns the stored legal entity feature lock deny-list (null = inherit the full plan). Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Legal entity ID' }),
    ApiResponse({ status: 200, description: 'Feature locks returned successfully.', type: FeatureLocksResponseDto }),
    ApiResponse({ status: 404, description: 'Legal entity not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiSetLegalEntityLocks() {
  return applyDecorators(
    ApiOperation({
      summary: 'Replace legal entity feature locks',
      description:
        'Replaces the legal entity feature lock deny-list (restriction within the plan ceiling; out-of-plan locks are inert). Null inherits the full plan. Requires Ed25519 signature headers (x-timestamp, x-signature).',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Legal entity ID' }),
    ApiBody({ type: SetFeatureLocksInternalDto }),
    ApiResponse({ status: 200, description: 'Feature locks updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Legal entity not found.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiListLegalEntityRoleAssignments() {
  return applyDecorators(
    ApiOperation({
      summary: 'List legal entity role assignments',
      description: 'Returns all role assignments directly targeting a legal entity with user and role names.',
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiParam({ name: 'id', description: 'Legal entity ID' }),
    ApiResponse({ status: 200, description: 'Role assignments retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiEnsureLegalEntityParties() {
  return applyDecorators(
    ApiOperation({
      summary: "Ensure every legal entity's party",
      description:
        "Creates the commerce party of each of the organization's legal entities that has none, and brings each existing party's name and country in line with its legal entity. Idempotent — run it once per organization after deploying the legal entity party, and again at any time. Requires Ed25519 signature headers (x-timestamp, x-signature).",
    }),
    ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
    ApiHeader({
      name: 'x-signature',
      description: 'Ed25519 signature of the canonical request (base64)',
      required: true,
    }),
    ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
    ApiResponse({
      status: 200,
      description: 'What each legal entity needed.',
      type: EnsureLegalEntityPartiesResponseDto,
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}
