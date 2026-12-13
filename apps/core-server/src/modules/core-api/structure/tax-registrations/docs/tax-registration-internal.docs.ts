import { CreateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/create-tax-registration.dto';
import { UpdateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/update-tax-registration.dto';
import { TaxRegistrationResponseDto } from '@commerce/tax-registrations/dto/response/tax-registration-response.dto';
import { TaxRegistrationsPageResponseDto } from '@commerce/tax-registrations/dto/response/tax-registrations-page-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';

const SIGNATURE_HEADERS = [
  ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
  ApiHeader({
    name: 'x-signature',
    description: 'Ed25519 signature of the canonical request (base64)',
    required: true,
  }),
  ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
];

const LEGAL_ENTITY_ID = ApiParam({ name: 'legalEntityId', description: 'Legal entity ID' });
const REGISTRATION_ID = ApiParam({ name: 'id', description: 'Tax registration ID' });
const UNSIGNED = ApiResponse({ status: 401, description: 'Invalid or missing request signature.' });

export function ApiTableByLegalEntityTaxRegistrationsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Legal entity tax registrations table',
      description:
        "Resolves one page of a legal entity's tax registrations from the page request (filters, search, sort, pagination) cloud sends for the view state it holds. The legal entity comes from the path, never from the filters. Requires Ed25519 signature headers (x-timestamp, x-signature).",
    }),
    ...SIGNATURE_HEADERS,
    ApiParam({ name: 'legalEntityId', description: 'Legal entity ID' }),
    ApiBody({ type: InternalTablePageDto }),
    ApiResponse({
      status: 200,
      description: 'Tax registrations page retrieved successfully.',
      type: TaxRegistrationsPageResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid legal entity ID or table query.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiListTaxRegistrationsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'List legal entity tax registrations',
      description: "Lists every tax registration a legal entity's party holds. Requires Ed25519 signature headers.",
    }),
    ...SIGNATURE_HEADERS,
    LEGAL_ENTITY_ID,
    ApiResponse({
      status: 200,
      description: 'Tax registrations retrieved successfully.',
      type: [TaxRegistrationResponseDto],
    }),
    UNSIGNED,
  );
}

export function ApiCreateTaxRegistrationInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a legal entity tax registration',
      description: "Adds a tax registration to a legal entity's party. Requires Ed25519 signature headers.",
    }),
    ...SIGNATURE_HEADERS,
    LEGAL_ENTITY_ID,
    ApiBody({ type: CreateTaxRegistrationDto }),
    ApiResponse({ status: 201, description: 'Tax registration added.', type: TaxRegistrationResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid registration details.' }),
    ApiResponse({ status: 409, description: 'The registration number is already held.' }),
    UNSIGNED,
  );
}

export function ApiUpdateTaxRegistrationInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a legal entity tax registration',
      description: "Updates one of a legal entity's tax registrations. Requires Ed25519 signature headers.",
    }),
    ...SIGNATURE_HEADERS,
    LEGAL_ENTITY_ID,
    REGISTRATION_ID,
    ApiBody({ type: UpdateTaxRegistrationDto }),
    ApiResponse({ status: 200, description: 'Tax registration updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid registration details.' }),
    ApiResponse({ status: 404, description: 'The legal entity holds no such registration.' }),
    UNSIGNED,
  );
}

export function ApiDeleteTaxRegistrationInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a legal entity tax registration',
      description:
        "Removes one of a legal entity's tax registrations no site trades under. Requires Ed25519 signature headers.",
    }),
    ...SIGNATURE_HEADERS,
    LEGAL_ENTITY_ID,
    REGISTRATION_ID,
    ApiResponse({ status: 200, description: 'Tax registration removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The legal entity holds no such registration.' }),
    ApiResponse({ status: 409, description: 'A site trades under this registration.' }),
    UNSIGNED,
  );
}
