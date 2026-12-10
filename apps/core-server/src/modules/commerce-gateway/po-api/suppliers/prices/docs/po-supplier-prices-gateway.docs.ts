import { AddSupplierItemPriceDto } from '@commerce/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import { UpdateSupplierItemPriceDto } from '@commerce/supplier-item-prices/dto/request/update-supplier-item-price.dto';
import { SupplierItemPriceHistoryResponseDto } from '@commerce/supplier-item-prices/dto/response/supplier-item-price-history-response.dto';
import { SupplierItemPriceTableResponseDto } from '@commerce/supplier-item-prices/dto/response/supplier-item-price-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const SUPPLIER_ITEM_PARAMS = [
  ApiParam({ name: 'id', description: 'Supplier ID' }),
  ApiParam({ name: 'itemId', description: 'Supplier item ID' }),
];

export function ApiAddPoSupplierItemPrice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a supplier item price',
      description:
        "Adds a validity-dated price of the purchasing organization: without a site every site of it pays it, with one of its sites only that site does, ahead of the price for all sites (SAP's plant-specific info record). The open price of the same level is closed the day before the new one starts (SAP ME11). The supplier must be enrolled in the purchasing organization and the price in one of its order currencies.",
    }),
    ...SUPPLIER_ITEM_PARAMS,
    ApiBody({ type: AddSupplierItemPriceDto }),
    ApiResponse({ status: 201, description: 'Price added; data holds the new price row.' }),
    ApiResponse({
      status: 400,
      description:
        'Validation failed, the site is not one of the purchasing organization, the supplier is not enrolled in it, the currency is not an order currency, or a price of the same level already starts on or after the date.',
    }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiUpdatePoSupplierItemPrice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a supplier item price',
      description:
        "Changes a price row's amount, scheme, MRP or end date. A price in force only takes an end date; a quotation's price changes only through its quotation.",
    }),
    ...SUPPLIER_ITEM_PARAMS,
    ApiParam({ name: 'priceId', description: 'Price row ID' }),
    ApiBody({ type: UpdateSupplierItemPriceDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The price is in force or was posted by a quotation.' }),
    ApiResponse({ status: 404, description: 'Price not found.' }),
  );
}

export function ApiFindPoSupplierItemPricesTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's prices",
      description:
        "Returns one page of the prices of the supplier's items in the purchasing organization — those for all sites and each site's own, named by item and site — by the user's saved table state; its supplierItemId context filter narrows them to one item.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SupplierItemPriceTableResponseDto }),
  );
}

export function ApiFindPoSupplierItemPriceHistory() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a supplier item's price history",
      description:
        "Returns the supplier item's price history in the purchasing organization in the saved context's currency and period: a line per site, by name, with what it pays (its own prices, and those for all sites on the days its own leave uncovered), the price in force, the one it replaced and the next scheduled. Charts the context's sites (at most 8), else every site of the purchasing organization.",
    }),
    ...SUPPLIER_ITEM_PARAMS,
    ApiResponse({ status: 200, type: SupplierItemPriceHistoryResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiDeletePoSupplierItemPrice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a supplier item price',
      description:
        "Deletes a price that has not taken effect, re-opening the price it closed. Prices in force are kept as history; a quotation's prices go with its posting.",
    }),
    ...SUPPLIER_ITEM_PARAMS,
    ApiParam({ name: 'priceId', description: 'Price row ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The price is in force or was posted by a quotation.' }),
    ApiResponse({ status: 404, description: 'Price not found.' }),
  );
}
