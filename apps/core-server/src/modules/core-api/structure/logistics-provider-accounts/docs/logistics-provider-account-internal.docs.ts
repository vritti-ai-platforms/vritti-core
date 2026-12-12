import { LogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/entity/logistics-provider-account.dto';
import { CreateLogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/request/create-logistics-provider-account.dto';
import { UpdateLogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/request/update-logistics-provider-account.dto';
import { LogisticsProviderAccountVerificationResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-account-verification-response.dto';
import { LogisticsProviderAccountsPageResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-accounts-page-response.dto';
import { LogisticsWebhookCheckStartedResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-webhook-check-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';

const ID = ApiParam({ name: 'id', description: 'Logistics provider account ID' });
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
const NOT_FOUND = ApiResponse({ status: 404, description: 'Logistics provider account not found.' });

export function ApiListLogisticsProviderAccountsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: "List the organization's logistics provider accounts",
      description: 'Every account the organization holds at a logistics provider, without its credentials.',
    }),
    ...ORG_HEADERS,
    ApiResponse({ status: 200, description: 'Accounts retrieved.', type: [LogisticsProviderAccountDto] }),
    UNAUTHORIZED,
  );
}

export function ApiFindForTableLogisticsProviderAccountsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Logistics provider accounts table',
      description:
        "Resolves one page of the organization's logistics provider accounts from the page request (filters, search, sort, pagination) cloud sends for the view state it holds. Credentials are never included.",
    }),
    ...ORG_HEADERS,
    ApiBody({ type: InternalTablePageDto }),
    ApiResponse({
      status: 200,
      description: 'Logistics provider accounts page retrieved.',
      type: LogisticsProviderAccountsPageResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid table page request.' }),
    UNAUTHORIZED,
  );
}

export function ApiStartLogisticsWebhookCheckInternal() {
  return applyDecorators(
    ApiOperation({
      summary: "Send a test update to a logistics provider account's webhook",
      description:
        "Books a dummy shipment on the provider's test system and cancels it at once, so the provider sends an update to the account's registered webhook. Refused for a live account.",
    }),
    ...ORG_HEADERS,
    ID,
    ApiResponse({
      status: 200,
      description: 'Test shipment booked and cancelled.',
      type: LogisticsWebhookCheckStartedResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Credentials not verified, a live account, or the provider refused.' }),
    UNAUTHORIZED,
    NOT_FOUND,
  );
}

export function ApiCreateLogisticsProviderAccountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a logistics provider account',
      description:
        'Has the provider check the credentials, then stores them encrypted. A provider can have several accounts, each with its own label. The package pricing settings (pricingBasis, volumetricDivisor, multiPackageEnabled) take their defaults when left out.',
    }),
    ...ORG_HEADERS,
    ApiBody({ type: CreateLogisticsProviderAccountDto }),
    ApiResponse({ status: 201, description: 'Account added.', type: CreateResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Unsupported provider, wrong credential fields or credentials the provider rejects.',
    }),
    UNAUTHORIZED,
    ApiResponse({ status: 409, description: 'The provider already has an account with this label.' }),
  );
}

export function ApiUpdateLogisticsProviderAccountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change a logistics provider account',
      description:
        'Changes the label, mode, credentials, webhook secret or package pricing settings (pricingBasis, volumetricDivisor, multiPackageEnabled); the provider is fixed. New credentials or a new mode are checked with the provider first.',
    }),
    ...ORG_HEADERS,
    ID,
    ApiBody({ type: UpdateLogisticsProviderAccountDto }),
    ApiResponse({ status: 200, description: 'Account updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Wrong credential fields or credentials the provider rejects.' }),
    UNAUTHORIZED,
    NOT_FOUND,
    ApiResponse({ status: 409, description: 'The provider already has an account with this label.' }),
  );
}

export function ApiVerifyLogisticsProviderAccountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: "Check a logistics provider account's credentials",
      description: 'Has the provider check the stored credentials and records when they passed.',
    }),
    ...ORG_HEADERS,
    ID,
    ApiResponse({
      status: 200,
      description: 'Credentials accepted by the provider.',
      type: LogisticsProviderAccountVerificationResponseDto,
    }),
    ApiResponse({ status: 400, description: 'The provider rejected the credentials.' }),
    UNAUTHORIZED,
    NOT_FOUND,
  );
}

export function ApiDeleteLogisticsProviderAccountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a logistics provider account',
      description: 'Refused while the organization, a legal entity or a site still ships with it.',
    }),
    ...ORG_HEADERS,
    ID,
    ApiResponse({ status: 200, description: 'Account removed.', type: SuccessResponseDto }),
    UNAUTHORIZED,
    NOT_FOUND,
    ApiResponse({ status: 409, description: 'The account is still in use.' }),
  );
}
