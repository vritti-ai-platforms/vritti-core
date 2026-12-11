import { BulkBlockSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-block-site-items.dto';
import { BulkCreateSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-create-site-items.dto';
import { BulkSetSiteItemsPurchasingGroupDto } from '@commerce/inventory-item-sites/dto/request/bulk-set-site-items-purchasing-group.dto';
import { BulkSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-site-items.dto';
import { InventoryItemLedgerTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-ledger-table-response.dto';
import { InventoryItemLotTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-lot-table-response.dto';
import { InventoryItemQuantTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-quant-table-response.dto';
import { SiteInventoryItemCountsResponseDto } from '@commerce/inventory-item-sites/dto/response/site-inventory-item-counts-response.dto';
import { AddSourcingRulesDto } from '@commerce/supplier-items/dto/request/add-sourcing-rules.dto';
import { DeleteSourcingRulesDto } from '@commerce/supplier-items/dto/request/delete-sourcing-rules.dto';
import { UpdateSourcingRulesDto } from '@commerce/supplier-items/dto/request/update-sourcing-rules.dto';
import { ItemSourcingRulesTableResponseDto } from '@commerce/supplier-items/dto/response/item-sourcing-rules-table-response.dto';
import { SourcingRulesAddPreviewResponseDto } from '@commerce/supplier-items/dto/response/sourcing-rules-add-preview-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

// Swagger decorator for POST setup/bulk
export function ApiBulkAddToSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add inventory items to the site',
      description:
        "Adds the selected items to the current site, each restocked manually until its levels are set and bought by the chosen purchasing group, else the organization's default. Refused whole while the site already carries any of them.",
    }),
    ApiBody({ type: BulkCreateSiteItemsDto }),
    ApiResponse({ status: 201, description: 'Items added to the site.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The purchasing group is inactive or does not exist.' }),
    ApiResponse({ status: 409, description: 'The site already carries a selected item.' }),
  );
}

// Swagger decorator for DELETE setup/bulk
export function ApiBulkRemoveFromSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove inventory items from the site',
      description:
        'Removes the selected items from the current site with their location settings there. Refused whole, naming each item, while the site does not carry one or one is still held: stock on hand, an open purchase, a purchase order with quantity still to come, a draft stock adjustment or goods receipt, or a stock transfer on its way in.',
    }),
    ApiBody({ type: BulkSiteItemsDto }),
    ApiResponse({ status: 200, description: 'Items removed from the site.', type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'A selected item is not carried here or is still in use at the site.' }),
  );
}

// Swagger decorator for POST setup/bulk/block
export function ApiBulkBlock() {
  return applyDecorators(
    ApiOperation({
      summary: 'Block purchasing of inventory items at the site',
      description:
        'Stops the current site buying the ticked items (up to 500) it carries, with one reason for all. Items it does not carry or has already blocked are skipped; stock on hand and goods already ordered still move.',
    }),
    ApiBody({ type: BulkBlockSiteItemsDto }),
    ApiResponse({ status: 200, description: 'Purchasing blocked.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No items or more than 500.' }),
    ApiResponse({ status: 409, description: 'None of the selected items can be blocked.' }),
  );
}

// Swagger decorator for POST setup/bulk/unblock
export function ApiBulkUnblock() {
  return applyDecorators(
    ApiOperation({
      summary: 'Allow purchasing of inventory items at the site',
      description:
        'Lets the current site buy the ticked items (up to 500) again where it has blocked them. Items not blocked here are skipped.',
    }),
    ApiBody({ type: BulkSiteItemsDto }),
    ApiResponse({ status: 200, description: 'Purchasing allowed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'No items or more than 500.' }),
    ApiResponse({ status: 409, description: 'None of the selected items is blocked here.' }),
  );
}

// Swagger decorator for GET :id/ledger/table
export function ApiGetLedgerTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get an item's ledger",
      description: "Returns the item's stock movements at the site, each quantity also in its display unit.",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiResponse({ status: 200, description: 'Ledger entries retrieved.', type: InventoryItemLedgerTableResponseDto }),
  );
}

// Swagger decorator for GET :id/quants/table
export function ApiGetQuantsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get an item's quants",
      description: "Returns the item's stock by location and lot at the site, each quantity also in its display unit.",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiResponse({ status: 200, description: 'Quants retrieved.', type: InventoryItemQuantTableResponseDto }),
  );
}

// Swagger decorator for GET :id/lots/table
export function ApiGetLotsTable() {
  return applyDecorators(
    ApiOperation({
      summary: "Get an item's lots",
      description: "Returns the item's lots at the site, each quantity also in its display unit.",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiResponse({ status: 200, description: 'Lots retrieved.', type: InventoryItemLotTableResponseDto }),
  );
}

// Swagger decorator for GET :id/counts
export function ApiFindInventoryItemCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count the rows of an inventory item's tabs",
      description:
        "One count per listing tab of the item's detail page at the site: its stock by location, lots, location setups, suppliers, sourcing rules, price rows, movements and quants, each with no table filters applied.",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiResponse({ status: 200, type: SiteInventoryItemCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Inventory item not found.' }),
  );
}

// Swagger decorator for PUT setup/bulk/purchasing-group
export function ApiBulkSetPurchasingGroup() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change the purchasing group of many inventory items at the site',
      description:
        'Changes the purchasing group (buyer desk) of the ticked items (up to 500) the current site carries to one active group; the others are skipped.',
    }),
    ApiBody({ type: BulkSetSiteItemsPurchasingGroupDto }),
    ApiResponse({ status: 200, description: 'Purchasing group set.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'No items or more than 500, or the purchasing group is inactive or does not exist.',
    }),
    ApiResponse({ status: 409, description: 'The site carries none of the selected items.' }),
  );
}

const ITEM_PARAM = ApiParam({ name: 'id', description: 'Inventory item ID' });

export function ApiCreateSourcingRules() {
  return applyDecorators(
    ApiOperation({
      summary: "Add the item's sourcing rules at the site",
      description:
        "Adds a rule at the current site for each supplier that has none for the item — preferred, allowed or blocked, with an optional validity. Each supplier must sell the item and be enrolled in the site's purchasing organization; a preferred rule takes over the item's preferred rule at the site.",
    }),
    ITEM_PARAM,
    ApiBody({ type: AddSourcingRulesDto }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'More than one supplier preferred, a supplier not available, or a validity that ends before it starts.',
    }),
  );
}

export function ApiUpdateSourcingRules() {
  return applyDecorators(
    ApiOperation({
      summary: "Change the item's sourcing rules at the site",
      description:
        'Sets the rule or validity of the given rules; a field left out is kept. Preferring one takes over the preferred rule at the site.',
    }),
    ITEM_PARAM,
    ApiBody({ type: UpdateSourcingRulesDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: "A rule is not the item's at the site." }),
  );
}

export function ApiFindSourcingRulesTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List the item's sourcing rules at the site",
      description:
        "Returns one page of the item's sourcing rules at the current site, each with its supplier, the units the supplier sells the item in, its rule and its validity today, by the user's saved table state.",
    }),
    ITEM_PARAM,
    ApiResponse({ status: 200, type: ItemSourcingRulesTableResponseDto }),
  );
}

export function ApiPreviewSourcingRules() {
  return applyDecorators(
    ApiOperation({
      summary: "Preview adding the item's sourcing rules at the site",
      description:
        'How many rules the add would create, how many suppliers already have one, and which supplier a preferred rule would take over from.',
    }),
    ITEM_PARAM,
    ApiBody({ type: AddSourcingRulesDto }),
    ApiResponse({ status: 200, type: SourcingRulesAddPreviewResponseDto }),
  );
}

export function ApiDeleteSourcingRules() {
  return applyDecorators(
    ApiOperation({ summary: "Remove the item's sourcing rules at the site" }),
    ITEM_PARAM,
    ApiBody({ type: DeleteSourcingRulesDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: "A rule is not the item's at the site." }),
  );
}
