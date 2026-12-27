import { ExchangeRatioLookupResponseDto } from '@commerce/exchange-rates/dto/request/exchange-ratio-query.dto';
import { InventoryItemUnitsResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-units-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';

const BASE_SELECT_QUERIES = [
  ApiQuery({ name: 'search', description: 'Search term to filter by name', required: false }),
  ApiQuery({ name: 'limit', description: 'Maximum number of results', required: false }),
  ApiQuery({ name: 'offset', description: 'Number of results to skip', required: false }),
  ApiQuery({ name: 'values', description: 'Comma-separated IDs to fetch specific options', required: false }),
  ApiQuery({ name: 'excludeIds', description: 'Comma-separated IDs to exclude', required: false }),
];

export function ApiCategoriesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get category select options',
      description: 'Returns paginated category options for the select component, scoped to the session site.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'role',
      description: 'Category role to list (GROUP or CATEGORY; default CATEGORY)',
      required: false,
    }),
    ApiQuery({ name: 'status', description: 'active | inactive (default active)', required: false }),
    ApiResponse({ status: 200, description: 'Category select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiInventoryItemMrpsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the MRP options of an inventory item or an offering variant',
      description:
        "Item mode returns an inventory item's printed MRPs; variant mode the MRPs a variant could be listed at — the recorded prices of whatever its bill of materials draws on, empty when nothing in the BOM has one, which the form reads as 'list for any batch'. Each option is labelled by its amount in minor units; amountLabel (asked for with amount, currencyCode and uomSymbol) reads it in its currency per its pack unit.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'variantId',
      description: 'Variant whose bill of materials decides the options; variant mode only, and required there',
      required: false,
    }),
    ApiQuery({
      name: 'inventoryItemId',
      description: 'Inventory item whose MRPs to list; item mode only, and required there',
      required: false,
    }),
    ApiQuery({
      name: 'currencyCode',
      description: 'Narrow to the MRPs printed in one currency — what a listing keyed to one may be priced in',
      required: false,
    }),
    ApiQuery({
      name: 'catalogId',
      description: 'Hide the MRPs this catalog already lists the variant at; variant mode only',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'MRP select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiInventoryItemLotsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get inventory item lot select options',
      description: 'Returns paginated lot options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'inventoryItemId', description: 'Filter lots to a specific inventory item', required: false }),
    ApiResponse({ status: 200, description: 'Inventory item lot select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiInventoryItemQuantsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get inventory item batch select options',
      description:
        "Returns paginated batch (quant) options for the select component: item mode an inventory item's, by lot and location; all mode every item's, by item and lot.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'inventoryItemId',
      description: 'Inventory item whose batches populate the select; item mode only, and required there',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Inventory item batch select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiInventoryItemSerialsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get inventory item serial select options',
      description: 'Returns paginated serial options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'quantId', description: 'Filter serials to a specific inventory quant', required: false }),
    ApiResponse({ status: 200, description: 'Inventory item serial select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiInventoryItemUnits() {
  return applyDecorators(
    ApiOperation({
      summary: "Get an inventory item's units",
      description:
        "Returns the units a quantity of the item can be entered in, each with its exact ratio to the item's primary unit, and which units are primary and displayed.",
    }),
    ApiParam({ name: 'id', description: 'Inventory item ID' }),
    ApiResponse({ status: 200, description: 'Units retrieved.', type: InventoryItemUnitsResponseDto }),
    ApiResponse({ status: 404, description: 'Inventory item not found.' }),
  );
}

export function ApiInventoryItemsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get inventory item select options',
      description:
        "Returns paginated inventory item options: plain mode with their primary unit; atSite mode a site's items with their stock and levels there (display, asked for with its inputs, in the item's display unit), blocked ones disabled; forSupplier mode those too, marking the supplier's items.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'excludeOnSupplierId',
      description: 'Exclude items that have all UOMs already linked to this supplier',
      required: false,
    }),
    ApiQuery({
      name: 'atSiteId',
      description:
        'The site whose items are listed; required in atSite and forSupplier modes, and in plain mode limits the list to the items the site carries',
      required: false,
    }),
    ApiQuery({
      name: 'notAtSiteId',
      description: 'Only the items this site does not carry yet; plain mode only',
      required: false,
    }),
    ApiQuery({
      name: 'stockAtSiteId',
      description:
        'The site whose free stock of each item (on hand less reserved, outside shipping locations) the freeStock additional returns; plain mode only, and freeStock is allowed only with it',
      required: false,
    }),
    ApiQuery({
      name: 'notOnPurchaseId',
      description: 'Only the items not on this purchase yet; atSite mode only',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Inventory item select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiLocationsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get storage location select options',
      description: 'Returns paginated storage location options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'locationRoles',
      description: 'Comma-separated location roles to filter options by',
      required: false,
    }),
    ApiQuery({ name: 'inventoryItemId', description: 'Optional inventory item context', required: false }),
    ApiQuery({
      name: 'atSiteId',
      description: "Only the locations of this one of the legal entity's sites",
      required: false,
    }),
    ApiResponse({ status: 400, description: "The site is not one of the legal entity's." }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiQuery({
      name: 'excludeUsedOnGoodsReceiptItemId',
      description: 'Hide locations already used by lines on this goods receipt item',
      required: false,
    }),
    ApiQuery({
      name: 'goodsReceiptLotId',
      description: 'Lot scope for excludeUsedOnGoodsReceiptItemId',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Storage location select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiOfferingVariantsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Offering variant options',
      description:
        'Active variants labelled by their offering name, with the variant code as the description. Scoped to one offering when offeringId is given, otherwise every reachable offering. Search matches the offering name or the variant code.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'offeringId',
      description: 'Offering whose variants are offered; all when omitted',
      required: false,
    }),
    ApiQuery({
      name: 'catalogId',
      description: 'Hide the variants this catalog already lists for any batch',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Variant options.' }),
  );
}

export function ApiOfferingsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get offering select options',
      description: 'Returns paginated active offering options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'catalogId',
      description: 'Hide the offerings whose every active variant this catalog already lists',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Offering select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPropertiesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get property select options',
      description:
        'Returns paginated active properties of the organization for the select component. Ask for the additionals code, type, uomDimensionId, decimalPlaces or isMultiValued to know how a picked property takes its values.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Property select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPropertyValuesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the values of a property as select options',
      description: "Returns the entries of a value list property in the list's own order.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'propertyId', required: true, description: 'The property whose values are listed' }),
    ApiResponse({ status: 200, description: 'Property value select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPropertyAllowedNumbersSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the numbers a property offers as select options',
      description:
        'Returns the numbers a number property offers to pick from, smallest first, each labelled with its unit.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'propertyId', required: true, description: 'The property whose numbers are listed' }),
    ApiResponse({ status: 200, description: 'Allowed number select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiCatalogsSelect() {
  return applyDecorators(
    ApiOperation({ summary: 'Catalog options', description: 'Price lists, for binding a channel to one.' }),
    ApiResponse({ status: 200, description: 'Catalog options.' }),
  );
}

export function ApiPosTerminalsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get POS terminal select options',
      description: 'Returns paginated POS terminal options for select dropdowns.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'POS terminal select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPurchaseOrderItemsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchase order line select options',
      description:
        'Returns paginated options for the lines of one purchase order, with `orderedQty`, `primaryUomQty`, `freePrimaryQty`, `receivedPrimaryQty`, `invoicedPrimaryQty`, `cancelledPrimaryQty`, `uomSymbol` and `allowDecimal` as additional values.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'purchaseOrderId',
      description: 'Purchase order whose lines populate the select',
      required: true,
    }),
    ApiResponse({ status: 200, description: 'Purchase order line select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiReceivableInboundDeliveriesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get receivable inbound delivery select options',
      description:
        'Returns paginated options for announced inbound deliveries that are not received or cancelled, have no draft goods receipt and still have something to receive — labelled by delivery number with the supplier as description and the expected date as an additional value.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Receivable inbound delivery select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiDeliverablePurchaseOrderItemsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get deliverable purchase order line select options',
      description:
        "Returns paginated options for the lines of an inbound delivery's supplier at its site, on confirmed purchase orders not fully received, not yet on the delivery and with quantity left to deliver (`deliverablePrimaryQty`, and `deliverableQty` in the line unit), sorted by PO number with it as the description — the inbound delivery line picker.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'inboundDeliveryId',
      description: 'Inbound delivery being filled; its supplier and site narrow the lines',
      required: true,
    }),
    ApiResponse({ status: 200, description: 'Deliverable purchase order line select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPurchaseOrdersSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchase order select options',
      description: 'Returns paginated purchase order options for select dropdowns.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'status', description: 'Optional status filter (single or comma-separated)', required: false }),
    ApiQuery({ name: 'supplierId', description: 'Optional supplier filter', required: false }),
    ApiResponse({ status: 200, description: 'Purchase order select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPurchasesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchase select options',
      description:
        "Returns paginated purchase options, newest first, for the workspace's site or every site of its legal entity. Keys default to `valueKey=id`, `labelKey=purchaseNumber` (also what `search` matches) and `descriptionKey=stage`, the computed stage: Requesting, Quoting, Sourcing or Procuring while open, Completed or Cancelled once closed.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Purchase select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiSupplierItemsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get supplier item select options',
      description:
        "Returns paginated supplier item options for select/filter components. priced mode (the default) carries the price in force; plain mode lists one supplier's items and units, with no price.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'supplierId',
      description: 'Filter to a specific supplier; required in plain mode',
      required: false,
    }),
    ApiQuery({
      name: 'purchaseOrderId',
      description:
        'Items orderable on this purchase order: set up at its site, priced as of its order date, and not already on it',
      required: false,
    }),
    ApiQuery({
      name: 'excludeOnGoodsReceiptId',
      description: 'Exclude supplier items whose (inventoryItemId, uomId) is already on this goods receipt',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Supplier item select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiSuppliersSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get supplier select options',
      description: "Returns paginated options of the legal entity's suppliers for select dropdowns.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'activeOnly', description: 'Only active suppliers', required: false }),
    ApiQuery({
      name: 'inventoryItemId',
      description: 'Only suppliers with a supplier item for this inventory item',
      required: false,
    }),
    ApiQuery({
      name: 'enrolledAtSiteId',
      description: "Only suppliers with an active enrollment at this one of the legal entity's sites",
      required: false,
    }),
    ApiQuery({
      name: 'pricedItemId',
      description:
        "Adds as itemPrice each supplier's price on onDate (else today) for this inventory item in pricedUomId at enrolledAtSiteId (both required with it), the site's own else the legal entity's — null when it has none in that unit",
      required: false,
    }),
    ApiQuery({
      name: 'pricedUomId',
      description: 'The unit pricedItemId is priced in; priced mode only, and required there',
      required: false,
    }),
    ApiQuery({
      name: 'onDate',
      description:
        "Priced mode only: the day itemPrice is read on (YYYY-MM-DD), not after today at enrolledAtSiteId, e.g. an allocation's order date; today when left out",
      required: false,
    }),
    ApiResponse({
      status: 400,
      description: "The site is not one of the legal entity's, or onDate is after today there.",
    }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
    ApiResponse({ status: 200, description: 'Supplier select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPaymentTermsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get payment term select options',
      description: 'Returns paginated published payment term options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Payment term select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPurchaseTypesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchase type select options',
      description:
        "Returns the purchase types a supplier's enrollment may be set to, each with its description and, in additionals, the documents its flow goes through in order (steps) and whether it is available. A type whose flow is not built yet is left out unless asked for in values, so an enrollment already set to it still resolves.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Purchase type select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPurchasingGroupsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get purchasing group select options',
      description:
        'Returns paginated purchasing group options of the organization for the select component: value id, label name, description code, ordered by name (or code). Only active groups unless includeInactive=true.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'includeInactive', required: false, type: Boolean, description: 'List inactive groups too' }),
    ApiResponse({ status: 200, description: 'Purchasing group select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiStorageTypesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get storage type select options',
      description: 'Returns paginated storage type options of the organization for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Storage type select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiExchangeRatioLookup() {
  return applyDecorators(
    ApiOperation({
      summary: 'Look up an exchange rate',
      description:
        "Returns what one currency is worth in another on a day for a kind of document — purchasing, sales or an invoice — as two whole numbers, from the organization's exchange rates: the latest rate that has started, of the rate type that kind of document converts at. The ratio is null when it keeps no rate for them. New orders and invoices start from it.",
    }),
    ApiResponse({ status: 200, type: ExchangeRatioLookupResponseDto }),
    ApiResponse({ status: 400, description: 'Unknown usage or currency, or a bad date.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiExchangeRateTypesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get exchange rate type select options',
      description:
        "Returns paginated options of the organization's exchange rate types for the select component: value id, label name, description code, ordered by name. Additionals, only when requested: twoWay (boolean) and referenceCurrencyCode (string or null).",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'additionalKeys',
      description: 'Comma-separated additionals to return: twoWay, referenceCurrencyCode',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Exchange rate type select options retrieved successfully.' }),
    ApiResponse({ status: 400, description: 'Unknown additional key.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPackagingTypesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get packaging type select options',
      description:
        'Returns paginated active packaging type options of the organization for the select component: value id, label name, description code, ordered by name (or code). Additionals, only when requested: length, width and height (numbers), and materials, the items one package of the type uses ({ name, quantity, uomSymbol } by name, [] when it has none).',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'additionalKeys',
      description: 'Comma-separated additionals to return: length, width, height, materials',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Packaging type select options retrieved successfully.' }),
    ApiResponse({ status: 400, description: 'Unknown additional key.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPriceExclusionGroupsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get exclusion group select options',
      description: 'Returns paginated exclusion group options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Exclusion group select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPriceListsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get price list select options',
      description: 'Returns paginated price list options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Price list select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPriceSearchSequencesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get price search sequence select options',
      description: 'Returns paginated price search sequence options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Price search sequence select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPriceElementsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get price element select options',
      description: 'Returns paginated price element options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Price element select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPricingSchemesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get pricing scheme select options',
      description: 'Returns paginated pricing scheme options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Pricing scheme select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiTaxClassesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get tax class select options',
      description: 'Returns paginated tax class options for the select component.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Tax class select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiTaxComponentsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get tax component select options',
      description:
        'Returns paginated tax component options for the select component (id → name, code as description). Pass `country` to offer only that country’s components.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'country', description: 'Uppercase ISO 3166-1 alpha-2 country code', required: false }),
    ApiResponse({ status: 200, description: 'Tax component select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiTaxGroupsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'List tax groups as dropdown options',
      description:
        'Returns tax groups formatted as select options (id → name, code as description), searchable and paginated. Pass `country` to offer only that country’s groups.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'country', description: 'Uppercase ISO 3166-1 alpha-2 country code', required: false }),
    ApiResponse({ status: 200, description: 'Tax group options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiTaxJurisdictionsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get tax jurisdiction select options',
      description:
        'Returns paginated tax jurisdiction options (id → name, code as description). Pass `country` to offer only that country’s states, counties, cities and districts.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'country', description: 'Uppercase ISO 3166-1 alpha-2 country code', required: false }),
    ApiResponse({ status: 200, description: 'Tax jurisdiction select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiUomSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get UOM select options',
      description: 'Returns paginated UOM options for select dropdowns.',
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'derivedOnly',
      description: 'When true, only derived units (non-base) are returned',
      required: false,
    }),
    ApiQuery({ name: 'baseOnly', description: 'When true, only base units are returned', required: false }),
    ApiQuery({ name: 'dimensionId', description: 'Filter to UOMs sharing the given dimension', required: false }),
    ApiQuery({
      name: 'inventoryItemId',
      description:
        "Restrict to UOMs the given inventory item can transact in; required in itemUnits mode, which adds each unit's primaryUomQty and uomQty",
      required: false,
    }),
    ApiQuery({
      name: 'supplierId',
      description: 'With inventoryItemId, only the units this supplier has no supplier item for yet',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'UOM select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiUomDimensionsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get UOM dimension select options',
      description:
        'Returns paginated unit dimension options for select dropdowns: every dimension (mode all, the default) or only the physical ones, which have a single base unit (mode physical).',
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'UOM dimension select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiSiteSuppliersSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get site supplier select options',
      description:
        "Returns paginated options of the legal entity's suppliers for a picker at the session site, each carrying its enrollment there.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({
      name: 'enrollmentStatus',
      description: 'Only suppliers ENROLLED or NOT_ENROLLED at the session site',
      required: false,
    }),
    ApiQuery({
      name: 'activeOnly',
      description: 'Only suppliers active supplier-wide whose enrollment at the session site, if any, is active',
      required: false,
    }),
    ApiQuery({
      name: 'pricedItemId',
      description:
        "Priced mode only, and required there: itemPrice is each supplier's price today for this inventory item in pricedUomId at the session site, the site's own else the legal entity's — null when it has none in that unit. The item's preferred supplier at the site, by a sourcing rule in force, comes first and carries isPreferred",
      required: false,
    }),
    ApiQuery({
      name: 'pricedUomId',
      description: 'The unit pricedItemId is priced in; priced mode only, and required there',
      required: false,
    }),
    ApiResponse({ status: 200, description: 'Site supplier select options retrieved successfully.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPartyCommunicationsSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get party communication select options',
      description:
        "Returns a party's active email or phone options (value id, label value). The ordering mode lists the ones an order to a supplier may go to: the supplier company's and, with personId, the chosen contact person's, groupable by partyId under each party's name.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiResponse({ status: 200, description: 'Party communication select options retrieved successfully.' }),
    ApiResponse({
      status: 400,
      description: 'Unknown mode, a missing partyId or channel, or a field key not allowed.',
    }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiPartyAddressesSelect() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get party address select options',
      description:
        "Returns a party's active address options (value id, label address): each address on one line as line 1, line 2, city, region postal code, country code.",
    }),
    ...BASE_SELECT_QUERIES,
    ApiQuery({ name: 'partyId', description: 'The party whose active addresses to list', required: true }),
    ApiResponse({ status: 200, description: 'Party address select options retrieved successfully.' }),
    ApiResponse({ status: 400, description: 'A missing partyId, or a field key not allowed.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}
