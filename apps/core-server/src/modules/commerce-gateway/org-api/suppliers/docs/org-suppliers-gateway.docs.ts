import { CompanyContactResponseDto } from '@commerce/party-relationships/dto/response/company-contact-response.dto';
import { SupplierItemCountsResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-counts-response.dto';
import { CreateOrgSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/create-org-supplier-le-enrollment.dto';
import { SetSupplierLeEnrollmentActiveDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-active.dto';
import { SetSupplierLeEnrollmentPaymentBlockedDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-payment-blocked.dto';
import { SetSupplierLeEnrollmentPostingBlockedDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-posting-blocked.dto';
import { UpdateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/update-supplier-le-enrollment.dto';
import { CreatedSupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/created-supplier-le-enrollment-response.dto';
import { OrgSupplierLeEnrollmentTableResponseDto } from '@commerce/supplier-le-enrollments/dto/response/org-supplier-le-enrollment-table-response.dto';
import { CreateOrgSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/create-org-supplier-po-enrollment.dto';
import { SetSupplierPoEnrollmentActiveDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-active.dto';
import { SetSupplierPoEnrollmentBlockedDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-blocked.dto';
import { UpdateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import { CreatedSupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/created-supplier-po-enrollment-response.dto';
import { SupplierPoEnrollmentTableResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-table-response.dto';
import { AddOrgSupplierItemDto } from '@commerce/suppliers/dto/request/add-org-supplier-item.dto';
import { AddSupplierOrderContactDto } from '@commerce/suppliers/dto/request/add-supplier-order-contact.dto';
import { BulkSetSupplierActiveDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-active.dto';
import { BulkSetSupplierItemDefaultLeadTimeDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-default-lead-time.dto';
import { BulkSetSupplierItemMinOrderDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-min-order.dto';
import { CreateSupplierDto } from '@commerce/suppliers/dto/request/create-supplier.dto';
import { SetSupplierActiveDto } from '@commerce/suppliers/dto/request/set-supplier-active.dto';
import { SetSupplierPostingBlockedDto } from '@commerce/suppliers/dto/request/set-supplier-posting-blocked.dto';
import { SetSupplierPurchasingBlockedDto } from '@commerce/suppliers/dto/request/set-supplier-purchasing-blocked.dto';
import { UpdateSupplierDto } from '@commerce/suppliers/dto/request/update-supplier.dto';
import { UpdateSupplierItemDto } from '@commerce/suppliers/dto/request/update-supplier-item.dto';
import { CreatedSupplierResponseDto } from '@commerce/suppliers/dto/response/created-supplier-response.dto';
import { SupplierCountsResponseDto } from '@commerce/suppliers/dto/response/supplier-counts-response.dto';
import { SupplierItemResponseDto } from '@commerce/suppliers/dto/response/supplier-item-response.dto';
import { SupplierItemTableResponseDto } from '@commerce/suppliers/dto/response/supplier-item-table-response.dto';
import { SupplierResponseDto } from '@commerce/suppliers/dto/response/supplier-response.dto';
import { SupplierTableResponseDto } from '@commerce/suppliers/dto/response/supplier-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const supplierParam = ApiParam({ name: 'id', description: 'Supplier ID' });
const purchasingOrganizationParam = ApiParam({
  name: 'purchasingOrganizationId',
  description: 'Purchasing organization ID',
});
const legalEntityParam = ApiParam({ name: 'legalEntityId', description: 'Legal entity ID' });
const itemParam = ApiParam({ name: 'itemId', description: 'Supplier item ID' });
const notFound = ApiResponse({ status: 404, description: 'Supplier not found.' });

export function ApiCreateOrgSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a supplier of the organization',
      description:
        'The supplier master, kept once for the organization: party, code and central blocks. Buying terms are set per purchasing organization and money data per legal entity.',
    }),
    ApiBody({ type: CreateSupplierDto }),
    ApiResponse({ status: 201, type: CreatedSupplierResponseDto }),
    ApiResponse({ status: 409, description: 'The party is already a supplier, or the code is taken.' }),
  );
}

export function ApiCreateOrgSupplierPoEnrollment() {
  return applyDecorators(
    ApiOperation({
      summary: 'Enroll a supplier in a purchasing organization',
      description:
        "The organization adds the supplier's buying terms in a purchasing organization it names — currency, payment term, purchase type, approval, tolerances and order contacts. The purchasing organization keeps them from then on.",
    }),
    supplierParam,
    ApiBody({ type: CreateOrgSupplierPoEnrollmentDto }),
    ApiResponse({ status: 201, type: CreatedSupplierPoEnrollmentResponseDto }),
    ApiResponse({ status: 400, description: 'The purchasing organization is inactive, or a term is invalid.' }),
    ApiResponse({ status: 404, description: 'The supplier or purchasing organization was not found.' }),
    ApiResponse({ status: 409, description: 'The supplier is already enrolled in the purchasing organization.' }),
  );
}

export function ApiCreateOrgSupplierLeEnrollment() {
  return applyDecorators(
    ApiOperation({
      summary: 'Enroll a supplier in a legal entity',
      description:
        "The organization adds the supplier's invoice and payment data in a legal entity it names — default payment term for invoices without a purchase order, payment method, pay-to account and blocks. The legal entity keeps them from then on.",
    }),
    supplierParam,
    ApiBody({ type: CreateOrgSupplierLeEnrollmentDto }),
    ApiResponse({ status: 201, type: CreatedSupplierLeEnrollmentResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The legal entity is inactive, or the payment term or account is unusable.',
    }),
    ApiResponse({ status: 404, description: 'The supplier or legal entity was not found.' }),
    ApiResponse({ status: 409, description: 'The supplier is already enrolled in the legal entity.' }),
  );
}

export function ApiAddOrgSupplierItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Add an item the supplier sells, in a unit, set up at the chosen sites' }),
    supplierParam,
    ApiBody({ type: AddOrgSupplierItemDto }),
    ApiResponse({ status: 201, type: SupplierItemResponseDto }),
    notFound,
  );
}

export function ApiUpdateOrgSupplier() {
  return applyDecorators(
    ApiOperation({ summary: "Update a supplier's code or notes" }),
    supplierParam,
    ApiBody({ type: UpdateSupplierDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    notFound,
  );
}

export function ApiUpdateOrgSupplierItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a supplier item' }),
    supplierParam,
    itemParam,
    ApiBody({ type: UpdateSupplierItemDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiUpdateOrgSupplierPoEnrollment() {
  return applyDecorators(
    ApiOperation({
      summary: "Update a supplier's buying terms in a purchasing organization",
      description:
        'The organization replaces the buying terms of a supplier enrolled in a purchasing organization it names — currency, payment term, purchase type, approval, tolerances and order contacts.',
    }),
    supplierParam,
    purchasingOrganizationParam,
    ApiBody({ type: UpdateSupplierPoEnrollmentDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A term is invalid.' }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiSetOrgSupplierPoEnrollmentActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in a purchasing organization' }),
    supplierParam,
    purchasingOrganizationParam,
    ApiBody({ type: SetSupplierPoEnrollmentActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiSetOrgSupplierPoEnrollmentPurchasingBlocked() {
  return applyDecorators(
    ApiOperation({
      summary: 'Block or unblock buying from a supplier in a purchasing organization',
      description:
        "Sets the purchasing organization's own block; buying stays blocked while the organization blocks it centrally.",
    }),
    supplierParam,
    purchasingOrganizationParam,
    ApiBody({ type: SetSupplierPoEnrollmentBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the purchasing organization.' }),
  );
}

export function ApiUpdateOrgSupplierLeEnrollment() {
  return applyDecorators(
    ApiOperation({
      summary: "Update a supplier's data in a legal entity",
      description:
        'The organization changes the default payment term, preferred payment method and preferred bank account of a supplier enrolled in a legal entity it names.',
    }),
    supplierParam,
    legalEntityParam,
    ApiBody({ type: UpdateSupplierLeEnrollmentDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The payment term is unusable, or the bank account and payment method do not fit together.',
    }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetOrgSupplierLeEnrollmentActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in a legal entity' }),
    supplierParam,
    legalEntityParam,
    ApiBody({ type: SetSupplierLeEnrollmentActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetOrgSupplierLeEnrollmentPostingBlocked() {
  return applyDecorators(
    ApiOperation({
      summary: "Block or unblock posting a supplier's invoices in a legal entity",
      description:
        "Sets the legal entity's own block; posting stays blocked while the organization blocks it centrally.",
    }),
    supplierParam,
    legalEntityParam,
    ApiBody({ type: SetSupplierLeEnrollmentPostingBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetOrgSupplierLeEnrollmentPaymentBlocked() {
  return applyDecorators(
    ApiOperation({
      summary: 'Block or unblock payments to a supplier in a legal entity',
      description:
        "Sets the legal entity's own payment block; payments stay blocked while the organization blocks posting centrally.",
    }),
    supplierParam,
    legalEntityParam,
    ApiBody({ type: SetSupplierLeEnrollmentPaymentBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled in the legal entity.' }),
  );
}

export function ApiSetOrgSupplierActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in the organization' }),
    supplierParam,
    ApiBody({ type: SetSupplierActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    notFound,
  );
}

export function ApiBulkSetOrgSupplierActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate several suppliers at once' }),
    ApiBody({ type: BulkSetSupplierActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
  );
}

export function ApiSetOrgSupplierPurchasingBlocked() {
  return applyDecorators(
    ApiOperation({ summary: 'Block or unblock buying from a supplier in every purchasing organization' }),
    supplierParam,
    ApiBody({ type: SetSupplierPurchasingBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    notFound,
  );
}

export function ApiSetOrgSupplierPostingBlocked() {
  return applyDecorators(
    ApiOperation({ summary: "Block or unblock posting a supplier's invoices and payments in every legal entity" }),
    supplierParam,
    ApiBody({ type: SetSupplierPostingBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    notFound,
  );
}

export function ApiBulkSetOrgSupplierItemMinOrder() {
  return applyDecorators(
    ApiOperation({ summary: 'Set (or clear) the minimum order of several supplier items' }),
    supplierParam,
    ApiBody({ type: BulkSetSupplierItemMinOrderDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
  );
}

export function ApiBulkSetOrgSupplierItemDefaultLeadTime() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set the default lead time of several supplier items',
      description: 'Every site of the items that does not set its own lead time follows it.',
    }),
    supplierParam,
    ApiBody({ type: BulkSetSupplierItemDefaultLeadTimeDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
  );
}

export function ApiFindOrgSupplierById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a supplier of the organization',
      description:
        'With its party, registrations, licenses and how many purchasing orgs and legal entities it is enrolled in.',
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierResponseDto }),
    notFound,
  );
}

export function ApiFindOrgSupplierItemById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a supplier item with its sites and prices' }),
    supplierParam,
    itemParam,
    ApiResponse({ status: 200, type: SupplierItemResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiFindOrgSuppliersTable() {
  return applyDecorators(
    ApiOperation({ summary: "List the organization's suppliers", description: 'Server-stored table state.' }),
    ApiResponse({ status: 200, type: SupplierTableResponseDto }),
  );
}

export function ApiFindOrgSupplierItemsTable() {
  return applyDecorators(
    ApiOperation({ summary: "List a supplier's items", description: 'Server-stored table state.' }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierItemTableResponseDto }),
  );
}

export function ApiFindOrgSupplierPoEnrollmentsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the purchasing orgs a supplier is enrolled in',
      description:
        "The supplier's buying terms in each purchasing organization of the org — currency, payment term, purchase type, approval and blocks — with each purchasing org's name and the approvers' names. Server-stored table state.",
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierPoEnrollmentTableResponseDto }),
  );
}

export function ApiFindOrgSupplierLeEnrollmentsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the legal entities a supplier is enrolled in',
      description:
        "The supplier's invoice and payment data in each legal entity of the org — default payment term, payment method, pay-to account and blocks — with each legal entity's name. Server-stored table state.",
    }),
    supplierParam,
    ApiResponse({ status: 200, type: OrgSupplierLeEnrollmentTableResponseDto }),
  );
}

export function ApiAddOrgSupplierOrderContact() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an order contact to a supplier',
      description:
        "Gives one of the supplier company's existing contacts the Ordering function. The contact itself is linked on the company; this only adds the function. The first order contact becomes the primary one.",
    }),
    supplierParam,
    ApiBody({ type: AddSupplierOrderContactDto }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({
      status: 404,
      description: 'The supplier was not found, or the person is not an active contact of its company.',
    }),
    ApiResponse({ status: 409, description: 'The contact already handles ordering.' }),
  );
}

export function ApiFindOrgSupplierOrderContacts() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's order contacts",
      description: "The supplier company's active contacts who handle ordering, the primary one first.",
    }),
    supplierParam,
    ApiResponse({ status: 200, type: [CompanyContactResponseDto] }),
    notFound,
  );
}

export function ApiFindOrgSupplierCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a supplier's items, people, purchasing orgs and legal entities",
      description: "One count per list tab of the supplier's detail page.",
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierCountsResponseDto }),
    notFound,
  );
}

export function ApiFindOrgSupplierItemCounts() {
  return applyDecorators(
    ApiOperation({ summary: "Count a supplier item's sites and prices", description: 'One count per list tab.' }),
    supplierParam,
    itemParam,
    ApiResponse({ status: 200, type: SupplierItemCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiDeleteOrgSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a supplier',
      description: 'Refused while purchase orders, quotations or prices reference it.',
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The supplier is in use.' }),
  );
}

export function ApiUnlinkOrgSupplierItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an item from a supplier' }),
    supplierParam,
    itemParam,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The supplier item has prices.' }),
  );
}
