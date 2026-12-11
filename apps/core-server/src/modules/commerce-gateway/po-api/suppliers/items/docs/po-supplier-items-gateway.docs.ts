import { BulkSetSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/bulk-set-supplier-item-purchasing-data.dto';
import { DeleteSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/delete-supplier-item-purchasing-data.dto';
import { SetSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/set-supplier-item-purchasing-data.dto';
import { SupplierItemPurchasingDataTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const SUPPLIER_PARAM = ApiParam({ name: 'id', description: 'Supplier ID' });

export function ApiBulkSetPoSupplierItems() {
  return applyDecorators(
    ApiOperation({
      summary: "Set the supplier's items' purchasing data",
      description:
        "Sets the lead time or minimum order the purchasing organization buys the supplier's items on, each at every site or one of its sites; an omitted field is left as it is, null hands it back to what it falls back to.",
    }),
    SUPPLIER_PARAM,
    ApiBody({ type: BulkSetSupplierItemPurchasingDataDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "Nothing to set, a site is not one of the purchasing organization's, or the minimum order does not fit an item's unit.",
    }),
    ApiResponse({ status: 404, description: 'Supplier or supplier item not found.' }),
  );
}

export function ApiFindPoSupplierItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List the supplier's items' purchasing data",
      description:
        "Returns one page of the supplier's items with the lead time and minimum order in force at the site its site context names — joined, never filtered, on that site — the scope each value comes from (the site, the purchasing organization for every site, or the organization) by name, what each falls back to and whether the site holds the item's own, by the user's saved table state. Empty until a site is named.",
    }),
    SUPPLIER_PARAM,
    ApiResponse({ status: 200, type: SupplierItemPurchasingDataTableResponseDto }),
  );
}

export function ApiSetPoSupplierItem() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a supplier item's purchasing data",
      description:
        "Creates or replaces the supplier item's own lead time and minimum order in the purchasing organization, for every site or one of its sites; both are written, and null hands a value back to what it falls back to.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'itemId', description: 'Supplier item ID' }),
    ApiBody({ type: SetSupplierItemPurchasingDataDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "The minimum order does not fit the item's unit." }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiDeletePoSupplierItems() {
  return applyDecorators(
    ApiOperation({
      summary: "Remove the supplier's items' purchasing data",
      description:
        "Removes the purchasing organization's purchasing data records of the supplier's items, each at one of its sites or at every site, so their lead time and minimum order fall back to the scope below.",
    }),
    SUPPLIER_PARAM,
    ApiBody({ type: DeleteSupplierItemPurchasingDataDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "A site is not one of the purchasing organization's." }),
    ApiResponse({ status: 404, description: 'Supplier or supplier item not found.' }),
  );
}
