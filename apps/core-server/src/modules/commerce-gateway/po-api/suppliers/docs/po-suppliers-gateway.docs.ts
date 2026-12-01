import { CreateSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/create-supplier-purchasing-org.dto';
import { SetSupplierPurchasingOrgActiveDto } from '@commerce/supplier-purchasing-orgs/dto/request/set-supplier-purchasing-org-active.dto';
import { SetSupplierPurchasingOrgBlockedDto } from '@commerce/supplier-purchasing-orgs/dto/request/set-supplier-purchasing-org-blocked.dto';
import { UpdateSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/update-supplier-purchasing-org.dto';
import { CreatedSupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/created-supplier-purchasing-org-response.dto';
import { SupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-response.dto';
import { SupplierPurchasingOrgTableResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const supplierParam = ApiParam({ name: 'id', description: 'Supplier ID' });

export function ApiCreatePoSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Extend a supplier to the purchasing organization',
      description:
        "Gives one of the organization's suppliers buying terms in the session purchasing organization: order currencies, payment term, purchase type, approval, quality check, tolerances, order contacts, Incoterms, minimum order value and confirmation. Amounts are in the order currency. Every site of the purchasing organization can then buy from it on these terms.",
    }),
    ApiBody({ type: CreateSupplierPurchasingOrgDto }),
    ApiResponse({ status: 201, type: CreatedSupplierPurchasingOrgResponseDto }),
    ApiResponse({
      status: 400,
      description: 'A pick, currency or amount is invalid, or the purchase type is not available.',
    }),
    ApiResponse({ status: 404, description: 'Supplier not found.' }),
    ApiResponse({ status: 409, description: 'The supplier is already extended to the purchasing organization.' }),
  );
}

export function ApiUpdatePoSupplier() {
  return applyDecorators(
    ApiOperation({
      summary: "Replace a supplier's buying terms in the purchasing organization",
      description: 'Every field is sent; amounts are in the order currency.',
    }),
    supplierParam,
    ApiBody({ type: UpdateSupplierPurchasingOrgDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A pick, currency or amount is invalid.' }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the purchasing organization.' }),
  );
}

export function ApiSetPoSupplierPurchasingBlocked() {
  return applyDecorators(
    ApiOperation({
      summary: 'Block or unblock buying from a supplier in the purchasing organization',
      description: 'A blocked supplier cannot be allocated or ordered from at any site of the purchasing organization.',
    }),
    supplierParam,
    ApiBody({ type: SetSupplierPurchasingOrgBlockedDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the purchasing organization.' }),
  );
}

export function ApiSetPoSupplierActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a supplier in the purchasing organization' }),
    supplierParam,
    ApiBody({ type: SetSupplierPurchasingOrgActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the purchasing organization.' }),
  );
}

export function ApiFindPoSupplierById() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a supplier's buying terms in the purchasing organization",
      description: 'Includes the approver names.',
    }),
    supplierParam,
    ApiResponse({ status: 200, type: SupplierPurchasingOrgResponseDto }),
    ApiResponse({ status: 404, description: 'The supplier is not extended to the purchasing organization.' }),
  );
}

export function ApiFindForTablePoSuppliers() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the suppliers extended to the purchasing organization',
      description:
        "Returns a page of the purchasing organization's suppliers with their terms, using the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: SupplierPurchasingOrgTableResponseDto }),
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
    ApiResponse({ status: 404, description: 'The supplier is not extended to the purchasing organization.' }),
    ApiResponse({ status: 409, description: 'Purchase orders or prices still name the supplier.' }),
  );
}
