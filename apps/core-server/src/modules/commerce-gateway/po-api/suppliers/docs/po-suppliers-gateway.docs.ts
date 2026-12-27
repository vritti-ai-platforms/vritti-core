import { CreateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import { SetSupplierPoEnrollmentActiveDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-active.dto';
import { SetSupplierPoEnrollmentBlockedDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-blocked.dto';
import { SetSupplierSitePaymentTermDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-site-payment-term.dto';
import { UpdateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import { CreatedSupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/created-supplier-po-enrollment-response.dto';
import { SupplierPoEnrollmentCountsResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-counts-response.dto';
import { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import { SupplierPoEnrollmentTableResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-table-response.dto';
import { SupplierSitePaymentTermResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-site-payment-term-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const supplierParam = ApiParam({ name: 'id', description: 'Supplier ID' });

export function ApiCreatePoSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Enroll a supplier in the purchasing organization',
      description:
        "Gives one of the organization's suppliers buying terms in the session purchasing organization: order currencies, payment term, what the supplier sends before the goods, how its invoice comes, whether goods may arrive with no order, approval, quality check, tolerances, order contacts, Incoterms, and minimum order value. Amounts are in the order currency. Every site of the purchasing organization can then buy from it on these terms.",
    }),
    ApiBody({ type: CreateSupplierPoEnrollmentDto }),
    ApiResponse({ status: 201, type: CreatedSupplierPoEnrollmentResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A pick, currency or amount is invalid, or the ordering, confirmation and invoicing given do not go together.',
    }),
    ApiResponse({ status: 404, description: 'Supplier not found.' }),
    ApiResponse({ status: 409, description: 'The supplier is already enrolled in the purchasing organization.' }),
  );
}

export function ApiUpdatePoSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: "Replace a supplier's buying terms in the purchasing organization",
      description: 'Every field is sent; amounts are in the order currency.',
    }),
    supplierParam,
    ApiBody({ type: UpdateSupplierPoEnrollmentDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A pick, currency or amount is invalid.' }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiSetPoSupplierPurchasingBlocked() {
  return applyDecorators(
    ApiOperation({
      summary: 'Block or unblock buying from a supplier in the purchasing organization',
      description: 'A blocked supplier cannot be allocated or ordered from at any site of the purchasing organization.',
    }),
    supplierParam,
    ApiBody({ type: SetSupplierPoEnrollmentBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiSetPoSupplierActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in the purchasing organization' }),
    supplierParam,
    ApiBody({ type: SetSupplierPoEnrollmentActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiFindPoSupplierById() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a supplier's buying terms in the purchasing organization",
      description: 'Includes the approver names.',
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierPoEnrollmentResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiFindForTablePoSuppliers() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the suppliers enrolled in the purchasing organization',
      description:
        "Returns a page of the purchasing organization's suppliers with their terms, using the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: SupplierPoEnrollmentTableResponseDto }),
  );
}

export function ApiFindPoSupplierCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a supplier's rows in the purchasing organization, one per tab",
      description:
        'How many items the supplier has, and its prices, sourcing rules and quotations in the purchasing organization.',
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierPoEnrollmentCountsResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiDeletePoSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a supplier from the purchasing organization',
      description: "Refused while the purchasing organization's purchase orders or prices name the supplier.",
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
    ApiResponse({ status: 409, description: 'Purchase orders or prices still name the supplier.' }),
  );
}

const siteParam = ApiParam({ name: 'siteId', description: 'Receiving site ID' });

export function ApiSetPoSupplierSitePaymentTerm() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a receiving site's own payment term for one of our own sites as supplier",
      description:
        "The site's orders from the supplier carry this term instead of the one on the supplier's buying terms. Only a site of another company than the supplying one owes anything, so only it takes one.",
    }),
    supplierParam,
    siteParam,
    ApiBody({ type: SetSupplierSitePaymentTermDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The supplier is not one of our own sites, the site is the supplying company's or not served here, or the term is not published.",
    }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiFindPoSupplierSitePaymentTerms() {
  return applyDecorators(
    ApiOperation({ summary: 'List the receiving sites with a payment term of their own for the supplier' }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierSitePaymentTermResponseDto, isArray: true }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiDeletePoSupplierSitePaymentTerm() {
  return applyDecorators(
    ApiOperation({
      summary: "Remove a receiving site's own payment term",
      description: "The site's orders carry the payment term on the supplier's buying terms again.",
    }),
    supplierParam,
    siteParam,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The site has no payment term of its own for the supplier.' }),
  );
}
