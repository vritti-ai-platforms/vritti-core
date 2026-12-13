import { LegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-account-response.dto';
import { LegalEntityBankAccountsPageResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-accounts-page-response.dto';
import { CreatePartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/create-party-bank-account-fields.dto';
import { PartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/party-bank-account-fields.dto';
import { SetBankAccountActiveDto } from '@commerce/party-bank-accounts/dto/request/set-bank-account-active.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';

const ID = { name: 'id', description: 'Bank account ID' };

const LEGAL_ENTITY_ID = { name: 'legalEntityId', description: 'Legal entity ID' };

const SIGNATURE_HEADERS = [
  ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
  ApiHeader({
    name: 'x-signature',
    description: 'Ed25519 signature of the canonical request (base64)',
    required: true,
  }),
  ApiHeader({ name: 'x-org-id', description: 'Organization ID scoping the request', required: true }),
];

const BANK_RULES =
  "The fields follow the bank country's rules from @vritti/platform/banking: each country takes its own account number format and bank code (IFSC in IN, routing number in US, sort code in GB, BSB in AU, transit in CA), IBAN countries need a valid IBAN of the country, and a field the country doesn't use is refused.";

export function ApiCreateBankAccountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create bank account',
      description: `Adds a bank account to a legal entity of the organization, in the shape of the Entity Details bank accounts. ${BANK_RULES} The account number and IBAN are unique per legal entity.`,
    }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiBody({ type: CreatePartyBankAccountFieldsDto }),
    ApiResponse({ status: 201, description: 'Bank account created successfully.', type: CreateResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "Invalid input, details that don't fit the bank country (one error per field), or a legal entity outside the organization.",
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
    ApiResponse({ status: 409, description: 'The legal entity already holds this account number or IBAN.' }),
  );
}

export function ApiUpdateBankAccountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update bank account',
      description: `Replaces a bank account's details; its status changes through the active route. ${BANK_RULES}`,
    }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiParam(ID),
    ApiBody({ type: PartyBankAccountFieldsDto }),
    ApiResponse({ status: 200, description: 'Bank account updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "Invalid input or details that don't fit the bank country." }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
    ApiResponse({ status: 404, description: 'Bank account not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The legal entity already holds this account number or IBAN, an inactive account was made primary, or a legal entity could no longer pay it by its preferred method.',
    }),
  );
}

export function ApiSetBankAccountActiveInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Activate or retire bank account',
      description:
        'Activates or retires a bank account. The primary account and an account a payout pays into stay active.',
    }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiParam(ID),
    ApiBody({ type: SetBankAccountActiveDto }),
    ApiResponse({ status: 200, description: 'Bank account status updated successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
    ApiResponse({ status: 404, description: 'Bank account not found.' }),
    ApiResponse({ status: 409, description: 'The account is the primary one or a payout pays into it.' }),
  );
}

export function ApiGetBankAccountInternal() {
  return applyDecorators(
    ApiOperation({ summary: 'Get bank account', description: 'Returns a single bank account by ID.' }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiParam(ID),
    ApiResponse({
      status: 200,
      description: 'Bank account retrieved successfully.',
      type: LegalEntityBankAccountResponseDto,
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
    ApiResponse({ status: 404, description: 'Bank account not found.' }),
  );
}

export function ApiFindForTableByLegalEntityBankAccountsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Legal entity bank accounts table',
      description:
        "Resolves one page of a legal entity's bank accounts from the page request (filters, search, sort, pagination) cloud sends for the view state it holds. The legal entity comes from the path, never from the filters. Requires Ed25519 signature headers (x-timestamp, x-signature).",
    }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiBody({ type: InternalTablePageDto }),
    ApiResponse({
      status: 200,
      description: 'Bank accounts page retrieved successfully.',
      type: LegalEntityBankAccountsPageResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid legal entity ID or table query.' }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiListBankAccountsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'List bank accounts of a legal entity',
      description: 'Returns every bank account held by the legal entity, newest first.',
    }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiResponse({
      status: 200,
      description: 'Bank accounts retrieved successfully.',
      type: [LegalEntityBankAccountResponseDto],
    }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
  );
}

export function ApiDeleteBankAccountInternal() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete bank account', description: 'Deletes a bank account.' }),
    ...SIGNATURE_HEADERS,
    ApiParam(LEGAL_ENTITY_ID),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Bank account deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 401, description: 'Invalid or missing request signature.' }),
    ApiResponse({ status: 404, description: 'Bank account not found.' }),
    ApiResponse({
      status: 409,
      description: 'A payout pays into the account, or a legal entity pays it by a preferred method.',
    }),
  );
}
