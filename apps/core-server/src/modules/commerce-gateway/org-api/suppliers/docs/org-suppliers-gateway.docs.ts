import { SupplierItemCountsResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-counts-response.dto';
import { AddOrgSupplierItemDto } from '@commerce/suppliers/dto/request/add-org-supplier-item.dto';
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
        'With its party, registrations, licenses and how many purchasing orgs and legal entities it is extended to.',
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

export function ApiFindOrgSupplierCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a supplier's items, quotations and people",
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
