import { CreateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/create-supplier-le-enrollment.dto';
import { SetSupplierLeEnrollmentActiveDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-active.dto';
import { SetSupplierLeEnrollmentPaymentBlockedDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-payment-blocked.dto';
import { SetSupplierLeEnrollmentPostingBlockedDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-posting-blocked.dto';
import { UpdateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/update-supplier-le-enrollment.dto';
import { CreatedSupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/created-supplier-le-enrollment-response.dto';
import { SupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/supplier-le-enrollment-response.dto';
import { SupplierLeEnrollmentTableResponseDto } from '@commerce/supplier-le-enrollments/dto/response/supplier-le-enrollment-table-response.dto';
import { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateLeSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Enroll a supplier in the legal entity',
      description:
        "Creates the supplier's legal-entity record — the term for invoices without a purchase order, the pay-to account and the payment and posting blocks — which the legal entity needs before it can post the supplier's invoices.",
    }),
    ApiBody({ type: CreateSupplierLeEnrollmentDto }),
    ApiResponse({ status: 201, type: CreatedSupplierLeEnrollmentResponseDto }),
    ApiResponse({ status: 400, description: 'A payment term or bank account that cannot be used.' }),
    ApiResponse({ status: 409, description: 'The supplier is already enrolled in the legal entity.' }),
  );
}

export function ApiUpdateLeSupplier() {
  return applyDecorators(
    ApiOperation({ summary: "Update a supplier's legal-entity data" }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: UpdateSupplierLeEnrollmentDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetLeSupplierActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in the legal entity' }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: SetSupplierLeEnrollmentActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetLeSupplierPaymentBlocked() {
  return applyDecorators(
    ApiOperation({ summary: 'Hold or release payments to a supplier from the legal entity' }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: SetSupplierLeEnrollmentPaymentBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetLeSupplierPostingBlocked() {
  return applyDecorators(
    ApiOperation({ summary: "Block or unblock posting a supplier's invoices and payments in the legal entity" }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: SetSupplierLeEnrollmentPostingBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiFindLeSupplierById() {
  return applyDecorators(
    ApiOperation({ summary: "Get a supplier's legal-entity data" }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SupplierLeEnrollmentResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiFindLeSuppliersTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the suppliers enrolled in the legal entity',
      description: "Server-stored table state; each row is the supplier's legal-entity record with its central flags.",
    }),
    ApiResponse({ status: 200, type: SupplierLeEnrollmentTableResponseDto }),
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

export function ApiFindLeSupplierPoEnrollments() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's buying terms by purchasing organization",
      description:
        "Returns the supplier's buying terms in each purchasing organization serving the legal entity — currencies, payment term, confirmation, invoicing and ordering controls, approval, tolerances and order contacts — read-only, each named by its purchasing organization.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: [SupplierPoEnrollmentResponseDto] }),
  );
}
