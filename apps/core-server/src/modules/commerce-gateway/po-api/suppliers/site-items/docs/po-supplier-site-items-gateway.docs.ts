import { AddPurchasingOrgSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/add-purchasing-org-supplier-site-item.dto';
import { BulkSetPurchasingOrgSupplierSiteItemPreferredDto } from '@commerce/supplier-items/dto/request/bulk-set-purchasing-org-supplier-site-item-preferred.dto';
import { SetSupplierItemPurchasingOrgDto } from '@commerce/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { UpdateSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/update-supplier-site-item.dto';
import { SupplierItemPurchasingOrgResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-org-response.dto';
import { SupplierSourceListTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-source-list-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const SUPPLIER_PARAM = ApiParam({ name: 'id', description: 'Supplier ID' });
const ITEM_PARAM = ApiParam({ name: 'itemId', description: 'Supplier item ID' });

export function ApiCreatePoSupplierSiteItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set a supplier item up at a site',
      description:
        "Adds the supplier item to the source list of one of the purchasing organization's sites: preferred or not, blocked or not, with an optional validity.",
    }),
    SUPPLIER_PARAM,
    ITEM_PARAM,
    ApiBody({ type: AddPurchasingOrgSupplierSiteItemDto }),
    ApiResponse({ status: 201, description: 'Supplier item set up at the site.' }),
    ApiResponse({
      status: 400,
      description: "Validation failed, or the site is not one of the purchasing organization's.",
    }),
    ApiResponse({ status: 409, description: 'The item is already set up at the site.' }),
  );
}

export function ApiUpdatePoSupplierSiteItem() {
  return applyDecorators(
    ApiOperation({
      summary: "Update a supplier item's settings at a site",
      description:
        'Changes a source list entry: whether it is the preferred source, whether it is blocked, and its validity.',
    }),
    SUPPLIER_PARAM,
    ITEM_PARAM,
    ApiParam({ name: 'siteItemId', description: 'Supplier site item ID' }),
    ApiBody({ type: UpdateSupplierSiteItemDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier site item not found.' }),
  );
}

export function ApiBulkSetPoSupplierSiteItemsPreferred() {
  return applyDecorators(
    ApiOperation({
      summary: 'Mark supplier items preferred at sites',
      description:
        'Marks the supplier items preferred (or not) at the chosen sites of the purchasing organization; items not set up at a site are skipped.',
    }),
    SUPPLIER_PARAM,
    ApiBody({ type: BulkSetPurchasingOrgSupplierSiteItemPreferredDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: "Validation failed, or a site is not one of the purchasing organization's.",
    }),
  );
}

export function ApiFindPoSupplierSiteItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's source list",
      description:
        "Returns one page of the supplier's source list across its items — each entry named by its site, with the lead time and minimum order in force there — by the user's saved table state; its supplierItemId context filter narrows it to one item.",
    }),
    SUPPLIER_PARAM,
    ApiResponse({ status: 200, type: SupplierSourceListTableResponseDto }),
  );
}

export function ApiDeletePoSupplierSiteItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a supplier item from a site',
      description: 'Removes the supplier item from the site; its price history there is kept.',
    }),
    SUPPLIER_PARAM,
    ITEM_PARAM,
    ApiParam({ name: 'siteItemId', description: 'Supplier site item ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier site item not found.' }),
  );
}

export function ApiSetPoSupplierItemPurchasingData() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a supplier item's purchasing data",
      description:
        "Sets the supplier item's own lead time and minimum order in the purchasing organization (SAP's purchasing-organization info record); null follows the organization default on the supplier item.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'itemId', description: 'Supplier item ID' }),
    ApiBody({ type: SetSupplierItemPurchasingOrgDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "The minimum order does not fit the item's unit." }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiFindPoSupplierItemPurchasingData() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a supplier item's purchasing data",
      description:
        "Returns the supplier item's own lead time and minimum order in the purchasing organization — for every site, or for the site given — beside what they fall back to.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'itemId', description: 'Supplier item ID' }),
    ApiResponse({ status: 200, type: SupplierItemPurchasingOrgResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}
