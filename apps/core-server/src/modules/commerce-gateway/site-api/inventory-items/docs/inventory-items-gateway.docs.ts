import { BulkBlockSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-block-site-items.dto';
import {
  BulkCreateSiteItemsDto,
  ManualBulkSiteItemDto,
  ReorderPointBulkSiteItemDto,
} from '@commerce/inventory-item-sites/dto/request/bulk-create-site-items.dto';
import { BulkSetSiteItemsPurchasingGroupDto } from '@commerce/inventory-item-sites/dto/request/bulk-set-site-items-purchasing-group.dto';
import { BulkSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-site-items.dto';
import { CREATE_SITE_ITEM_DTOS } from '@commerce/inventory-item-sites/dto/request/create-site-item.dto';
import { REPLENISHMENT_DTOS } from '@commerce/inventory-item-sites/dto/request/replenishment.dto';
import { SetValuationDto } from '@commerce/inventory-item-sites/dto/request/set-valuation.dto';
import { InventoryItemLedgerTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-ledger-table-response.dto';
import { InventoryItemLotTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-lot-table-response.dto';
import { InventoryItemQuantTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-quant-table-response.dto';
import { InventoryItemSiteResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-site-response.dto';
import { ItemValuationResponseDto } from '@commerce/inventory-item-sites/dto/response/item-valuation-response.dto';
import { SiteInventoryItemCountsResponseDto } from '@commerce/inventory-item-sites/dto/response/site-inventory-item-counts-response.dto';
import { SiteItemCandidateTableResponseDto } from '@commerce/inventory-item-sites/dto/response/site-item-candidate-table-response.dto';
import { ValuationDefaultResponseDto } from '@commerce/inventory-item-sites/dto/response/valuation-default-response.dto';
import { AddSourcingRulesDto } from '@commerce/supplier-items/dto/request/add-sourcing-rules.dto';
import { DeleteSitePurchasingDataDto } from '@commerce/supplier-items/dto/request/delete-site-purchasing-data.dto';
import { MoveSourcingRuleDto } from '@commerce/supplier-items/dto/request/move-sourcing-rule.dto';
import { SetSitePurchasingDataDto } from '@commerce/supplier-items/dto/request/set-site-purchasing-data.dto';
import { UpdateSourcingRuleDto } from '@commerce/supplier-items/dto/request/update-sourcing-rule.dto';
import {
  SourcingRuleMoveDefaultsResponseDto,
  SourcingRulesChangePreviewResponseDto,
  SourcingRuleTimelineTableResponseDto,
} from '@commerce/supplier-items/dto/response/sourcing-rule-timeline-response.dto';
import { SupplierItemPurchasingDataTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiExtraModels, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { ApiDiscriminatedBody } from '@vritti/api-sdk/decorators';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const LEVELS_RULE =
  "With REORDER_POINT the safety stock must be from 0 up to the reorder point, the reorder point above 0 and the maximum stock above the reorder point, each a whole number when the item's unit cannot be split; with MANUAL no levels are kept.";

// Swagger decorator for POST :id/setup
export function ApiAddToSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an inventory item to the site',
      description: `Adds the item to the current site with how the site replenishes it, which lets the site buy and stock it, bought by the chosen purchasing group, else the organization's default. ${LEVELS_RULE}`,
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiDiscriminatedBody('replenishment', CREATE_SITE_ITEM_DTOS),
    ApiResponse({ status: 201, description: 'Item added to the site.', type: InventoryItemSiteResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Validation failed, the levels are out of order or not whole numbers in a unit that cannot be split, or the purchasing group is inactive or does not exist.',
    }),
    ApiResponse({ status: 409, description: 'The site already carries the item.' }),
  );
}

// Swagger decorator for POST setup/bulk
export function ApiBulkAddToSite() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add inventory items to the site',
      description:
        "Adds the picked items to the current site, each with how it is restocked there — MANUAL with no levels, or REORDER_POINT with a safety stock, a reorder point and a maximum under the same rules as adding one item — and bought by the chosen purchasing group, else the organization's default. Refused whole when any item is missing, already carried here or has invalid levels: the 409's errors name each such row as items.<inventoryItemId>.",
    }),
    ApiExtraModels(ManualBulkSiteItemDto, ReorderPointBulkSiteItemDto),
    ApiBody({ type: BulkCreateSiteItemsDto }),
    ApiResponse({ status: 201, description: 'Items added to the site.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'A row is malformed, an item is sent twice, or the purchasing group is inactive or does not exist.',
    }),
    ApiResponse({
      status: 409,
      description: 'An item is missing, already carried at the site or has invalid stock levels; nothing is added.',
    }),
  );
}

// Swagger decorator for PATCH :id/setup
export function ApiSetValuation() {
  return applyDecorators(
    ApiOperation({
      summary: "Set an inventory item's valuation price at the site",
      description:
        'Sets how the item is valued at the current site and what one stock unit is worth there. With a moving average every receipt is averaged into the price; a standard price stays until it is set again.',
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiBody({ type: SetValuationDto }),
    ApiResponse({ status: 200, description: 'Valuation price updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "The price is not above zero or not in the legal entity's currency." }),
    ApiResponse({ status: 404, description: 'The site does not carry this item.' }),
  );
}

export function ApiFindValuation() {
  return applyDecorators(
    ApiOperation({ summary: "Get an inventory item's valuation price at the site" }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiResponse({ status: 200, type: ItemValuationResponseDto }),
    ApiResponse({ status: 404, description: 'The site does not carry this item.' }),
  );
}

export function ApiFindValuationDefault() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the price control new items start with at the site',
      description: "The site's legal entity sets it; an item added to the site keeps it unless another is asked for.",
    }),
    ApiResponse({ status: 200, type: ValuationDefaultResponseDto }),
  );
}

export function ApiUpdateReplenishment() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change how the site replenishes an inventory item',
      description: `Replaces the replenishment and levels of the item at the current site. ${LEVELS_RULE}`,
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiDiscriminatedBody('replenishment', REPLENISHMENT_DTOS),
    ApiResponse({ status: 200, description: 'Replenishment updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Validation failed, or the levels are out of order or not whole numbers in a unit that cannot be split.',
    }),
    ApiResponse({ status: 404, description: 'The site does not carry the item.' }),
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

// Swagger decorator for GET candidates/table
export function ApiGetCandidatesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the items to add to the site',
      description:
        "Returns one page of the organization's inventory items the current site does not carry yet, each with its category and primary unit, filtered by the saved Add Items table state (categories in the context bar, item type in the panel), searched by name or SKU and sorted by name unless the state says otherwise.",
    }),
    ApiResponse({ status: 200, description: 'Candidates retrieved.', type: SiteItemCandidateTableResponseDto }),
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
const RULE_PARAM = ApiParam({ name: 'ruleId', description: 'Sourcing rule ID' });

export function ApiCreateSourcingRules() {
  return applyDecorators(
    ApiOperation({
      summary: "Add the item's sourcing rules at the site",
      description:
        "Adds a rule at the current site for each supplier over the period: allowed (a supplier new to the item's order goes last) or blocked. Each supplier's own rules the period overlaps are cut around it; no other supplier's rule changes. Each supplier must sell the item.",
    }),
    ITEM_PARAM,
    ApiBody({ type: AddSourcingRulesDto }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: "A supplier doesn't sell the item, or the period ends before it starts." }),
  );
}

export function ApiUpdateSourcingRule() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change one sourcing rule',
      description:
        "Sets the rule's rule and period. An allowed rule keeps its place in the order; the supplier's other rules it now overlaps are cut around it.",
    }),
    ITEM_PARAM,
    RULE_PARAM,
    ApiBody({ type: UpdateSourcingRuleDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: "The rule is not the item's at the site." }),
  );
}

export function ApiMoveSourcingRule() {
  return applyDecorators(
    ApiOperation({
      summary: "Move a supplier in the item's order",
      description:
        "Puts the supplier right before or right after another from a day until a day (no end when omitted). Only the moved supplier's rules change: they are cut where the move starts and ends, and wherever its neighbours differ between periods.",
    }),
    ITEM_PARAM,
    ApiBody({ type: MoveSourcingRuleDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A supplier has no place in the order on the day the move starts.' }),
  );
}

export function ApiFindSourcingRulesTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List the item's sourcing timeline at the site",
      description:
        "Returns one page of suppliers that sell the item or have a rule for it at the current site, each with its rules cut where its place in the order changes. The search, the rule and position filters and the default order read the table's as-of day (today when it names none).",
    }),
    ITEM_PARAM,
    ApiResponse({ status: 200, type: SourcingRuleTimelineTableResponseDto }),
  );
}

export function ApiPreviewSourcingRules() {
  return applyDecorators(
    ApiOperation({
      summary: "Preview adding the item's sourcing rules at the site",
      description:
        'Every supplier whose rules or place the add would change, before and after, and the allowed suppliers not yet orderable.',
    }),
    ITEM_PARAM,
    ApiBody({ type: AddSourcingRulesDto }),
    ApiResponse({ status: 200, type: SourcingRulesChangePreviewResponseDto }),
  );
}

export function ApiPreviewSourcingRuleUpdate() {
  return applyDecorators(
    ApiOperation({ summary: 'Preview changing one sourcing rule' }),
    ITEM_PARAM,
    RULE_PARAM,
    ApiBody({ type: UpdateSourcingRuleDto }),
    ApiResponse({ status: 200, type: SourcingRulesChangePreviewResponseDto }),
  );
}

export function ApiPreviewSourcingRuleMove() {
  return applyDecorators(
    ApiOperation({ summary: "Preview moving a supplier in the item's order" }),
    ITEM_PARAM,
    ApiBody({ type: MoveSourcingRuleDto }),
    ApiResponse({ status: 200, type: SourcingRulesChangePreviewResponseDto }),
  );
}

export function ApiFindSourcingRuleMoveDefaults() {
  return applyDecorators(
    ApiOperation({
      summary: 'Where a move ends by default',
      description:
        "The day before the item's order next changes after the move's first day, so a drag made on one day's order never undoes a later change.",
    }),
    ITEM_PARAM,
    ApiResponse({ status: 200, type: SourcingRuleMoveDefaultsResponseDto }),
  );
}

export function ApiDeleteSourcingRule() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove one sourcing rule',
      description: "Its period is left with no rule for the supplier; the others close up in the item's order.",
    }),
    ITEM_PARAM,
    RULE_PARAM,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: "The rule is not the item's at the site." }),
  );
}

const SUPPLIER_ITEM_PARAM = ApiParam({ name: 'supplierItemId', description: "One of the item's supplier items" });

export function ApiSetSitePurchasingData() {
  return applyDecorators(
    ApiOperation({
      summary: "Set the site's purchasing data for a supplier item",
      description:
        "Sets the site's own lead time and minimum order for the supplier item in a purchasing organization serving the site; they override the purchasing organization's for every site.",
    }),
    ITEM_PARAM,
    SUPPLIER_ITEM_PARAM,
    ApiBody({ type: SetSitePurchasingDataDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The purchasing organization does not serve the site.' }),
    ApiResponse({ status: 404, description: 'The supplier item does not sell the inventory item.' }),
  );
}

export function ApiGetPurchasingDataTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List the item's purchasing data at the site",
      description:
        "Every supplier item of the item with its price, lead time and minimum order in force at the site in the purchasing organization the table's context names, each value labelled with the scope it comes from. Empty until the context names a purchasing organization serving the site.",
    }),
    ITEM_PARAM,
    ApiResponse({ status: 200, type: SupplierItemPurchasingDataTableResponseDto }),
  );
}

export function ApiDeleteSitePurchasingData() {
  return applyDecorators(
    ApiOperation({
      summary: "Remove the site's purchasing data for a supplier item",
      description: "The lead time and minimum order fall back to the purchasing organization's for every site.",
    }),
    ITEM_PARAM,
    SUPPLIER_ITEM_PARAM,
    ApiBody({ type: DeleteSitePurchasingDataDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The purchasing organization does not serve the site.' }),
  );
}
