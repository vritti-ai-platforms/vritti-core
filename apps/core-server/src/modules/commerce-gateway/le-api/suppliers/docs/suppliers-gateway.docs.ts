import { CreateSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/create-supplier-legal-entity.dto';
import { SetSupplierLegalEntityActiveDto } from '@commerce/supplier-legal-entities/dto/request/set-supplier-legal-entity-active.dto';
import { SetSupplierLegalEntityPaymentBlockedDto } from '@commerce/supplier-legal-entities/dto/request/set-supplier-legal-entity-payment-blocked.dto';
import { SetSupplierLegalEntityPostingBlockedDto } from '@commerce/supplier-legal-entities/dto/request/set-supplier-legal-entity-posting-blocked.dto';
import { UpdateSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/update-supplier-legal-entity.dto';
import { CreatedSupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/created-supplier-legal-entity-response.dto';
import { SupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/supplier-legal-entity-response.dto';
import { SupplierLegalEntityTableResponseDto } from '@commerce/supplier-legal-entities/dto/response/supplier-legal-entity-table-response.dto';
import { SupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateLeSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Extend a supplier to the legal entity',
      description:
        "Creates the supplier's legal-entity record — the term for invoices without a purchase order, the pay-to account and the payment and posting blocks — which the legal entity needs before it can post the supplier's invoices.",
    }),
    ApiBody({ type: CreateSupplierLegalEntityDto }),
    ApiResponse({ status: 201, type: CreatedSupplierLegalEntityResponseDto }),
    ApiResponse({ status: 400, description: 'A payment term or bank account that cannot be used.' }),
    ApiResponse({ status: 409, description: 'The supplier is already extended to the legal entity.' }),
  );
}

export function ApiUpdateLeSupplier() {
  return applyDecorators(
    ApiOperation({ summary: "Update a supplier's legal-entity data" }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: UpdateSupplierLegalEntityDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the legal entity.' }),
  );
}

export function ApiSetLeSupplierActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in the legal entity' }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: SetSupplierLegalEntityActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the legal entity.' }),
  );
}

export function ApiSetLeSupplierPaymentBlocked() {
  return applyDecorators(
    ApiOperation({ summary: 'Hold or release payments to a supplier from the legal entity' }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: SetSupplierLegalEntityPaymentBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the legal entity.' }),
  );
}

export function ApiSetLeSupplierPostingBlocked() {
  return applyDecorators(
    ApiOperation({ summary: "Block or unblock posting a supplier's invoices and payments in the legal entity" }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: SetSupplierLegalEntityPostingBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the legal entity.' }),
  );
}

export function ApiFindLeSupplierById() {
  return applyDecorators(
    ApiOperation({ summary: "Get a supplier's legal-entity data" }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SupplierLegalEntityResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the legal entity.' }),
  );
}

export function ApiFindLeSuppliersTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the suppliers extended to the legal entity',
      description: "Server-stored table state; each row is the supplier's legal-entity record with its central flags.",
    }),
    ApiResponse({ status: 200, type: SupplierLegalEntityTableResponseDto }),
  );
}

export function ApiDeleteLeSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a supplier from the legal entity',
      description: 'Refused while the legal entity has supplier invoices of it.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The legal entity has invoices of the supplier.' }),
  );
}

export function ApiFindLeSupplierPurchasingOrgs() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's buying terms by purchasing organization",
      description:
        "Returns the supplier's buying terms in each purchasing organization serving the legal entity — currencies, payment term, purchase type, approval, tolerances and order contacts — read-only, each named by its purchasing organization.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: [SupplierPurchasingOrgResponseDto] }),
  );
}
