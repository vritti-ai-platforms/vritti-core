import { CreatedVariantInventoryItemResponseDto } from '@commerce/offerings/dto/response/created-variant-inventory-item-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { BulkDeleteVariantsDto } from '../dto/request/bulk-delete-variants.dto';
import { OfferingAttributeResponseDto } from '../dto/response/offering-attribute-response.dto';
import {
  ChannelVariantPagesTableResponseDto,
  OFFERING_CHANNEL_TYPES,
  OfferingChannelTypeResponseDto,
} from '../dto/response/offering-channel-response.dto';
import { OfferingCountsResponseDto } from '../dto/response/offering-counts-response.dto';
import { OfferingDimensionResponseDto } from '../dto/response/offering-dimension-response.dto';
import { OfferingResponseDto } from '../dto/response/offering-response.dto';
import { OfferingTableResponseDto } from '../dto/response/offering-table-response.dto';
import { OfferingVariantCountsResponseDto } from '../dto/response/offering-variant-counts-response.dto';
import { OfferingVariantResponseDto } from '../dto/response/offering-variant-response.dto';
import { OfferingVariantTableResponseDto } from '../dto/response/offering-variant-table-response.dto';
import { VariantBomResponseDto } from '../dto/response/variant-bom-response.dto';
import { VariantCombinationsResponseDto } from '../dto/response/variant-combinations-response.dto';

const NOT_OWNED = { status: 403, description: 'Owned by a wider scope — switch workspace to change it.' };
const UNAUTHORIZED = { status: 401, description: 'Unauthorized.' };
const NOT_FOUND = { status: 404, description: 'Not found or out of reach.' };
const ID = { name: 'id', description: 'Identifier' };
const OFFERING_ID = { name: 'offeringId', description: 'Offering identifier' };
const TARGET_ID = { name: 'targetId', description: 'App or till identifier — where this offering sells' };
const CHANNEL_TYPE = {
  name: 'channelType',
  enum: OFFERING_CHANNEL_TYPES,
  description: 'How the target sells: POS for a till, APP or B2B for an app',
};

export function ApiOfferingsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Offerings data table',
      description: "One page of reachable offerings, merged with the caller's saved table view state.",
    }),
    ApiResponse({ status: 200, type: OfferingTableResponseDto, description: 'Offerings page retrieved.' }),
    ApiResponse(UNAUTHORIZED),
  );
}

export function ApiGetOffering() {
  return applyDecorators(
    ApiOperation({ summary: 'Get an offering', description: 'One offering with its dimension and variant counts.' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OfferingResponseDto, description: 'Offering retrieved.' }),
    ApiResponse(NOT_FOUND),
    ApiResponse(UNAUTHORIZED),
  );
}

export function ApiFindOfferingCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count an offering's dimensions, attributes and variants",
      description: "One count per tab of the offering's detail page, so each tab can show how many rows it lists.",
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OfferingCountsResponseDto }),
    ApiResponse(NOT_FOUND),
    ApiResponse(UNAUTHORIZED),
  );
}

export function ApiCreateOffering() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create an offering',
      description:
        'Creates an offering owned by the calling workspace. It stays inactive until it has at least one variant.',
    }),
    ApiResponse({ status: 201, type: OfferingResponseDto, description: 'Offering created.' }),
    ApiResponse({ status: 409, description: 'Code or name already used.' }),
    ApiResponse(UNAUTHORIZED),
  );
}

export function ApiUpdateOffering() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an offering',
      description:
        'Fulfilment type is create-only — it drives the rules existing variants were built against. The code may change, but stored SKUs are never recomputed, so it only shapes variants created afterwards.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Offering updated.' }),
    ApiResponse(NOT_OWNED),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetOfferingStatus() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate an offering', description: 'Refused while it has no variants.' }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Offering activation changed.' }),
    ApiResponse({ status: 409, description: 'No variants yet.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiBulkSetOfferingStatus() {
  return applyDecorators(
    ApiOperation({
      summary: 'Mark many offerings active or inactive',
      description: 'All or nothing — refused unless every selected offering may make the move.',
    }),
    ApiResponse({ status: 200, description: 'Offering activation changed.' }),
    ApiResponse({ status: 409, description: 'Some of them have no variants yet.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiDeleteOffering() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete an offering',
      description: 'Refused while it still has variants — a variant may carry stock or order history.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Offering deleted.' }),
    ApiResponse({ status: 409, description: 'Still has variants.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiListOfferingDimensions() {
  return applyDecorators(
    ApiOperation({
      summary: 'List an offering’s dimensions',
      description: 'Dimensions with their values, in the order their codes appear in a derived variant code.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: [OfferingDimensionResponseDto], description: 'Dimensions retrieved.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiCreateOfferingDimension() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a custom dimension',
      description:
        'Appends an empty dimension defined inline. Existing variants are unaffected — a variant carries whichever dimensions apply to it. Its values are set through the values endpoint.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 201, type: OfferingDimensionResponseDto, description: 'Dimension added.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiCreateOfferingDimensionWithValuesAndTemplate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a dimension from a template',
      description:
        'Appends a dimension seeded from a template — its code, name and values are copied server-side, so the request carries only the template reference. The copy keeps no link back, so editing the template later never reshapes the offering.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 201, type: OfferingDimensionResponseDto, description: 'Dimension added from template.' }),
    ApiResponse({ status: 400, description: 'Template has no values.' }),
    ApiResponse(NOT_FOUND),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiUpsertOfferingDimensionValues() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a dimension's values",
      description:
        'Replaces the value set. Values already carried by a variant cannot be dropped — the variant holds a foreign key to them and their codes are part of its stored code.',
    }),
    ApiParam({ name: 'dimensionId', description: 'Dimension identifier' }),
    ApiResponse({ status: 200, description: 'Values saved.' }),
    ApiResponse({ status: 400, description: 'Duplicate value code.' }),
    ApiResponse({ status: 409, description: 'A value in use by existing variants was removed.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiReorderOfferingDimensions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder dimensions',
      description:
        'Sets the axis order, which is the order their codes appear in a derived variant code. Refused once the offering has variants — their codes are built from the current order, so changing it would rewrite identifiers already in use.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Order updated.' }),
    ApiResponse({ status: 400, description: "The list does not match the offering's dimensions." }),
    ApiResponse({ status: 409, description: 'Variants exist, so the order is locked.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiDeleteOfferingDimension() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a dimension',
      description: 'Refused while any variant holds one of its values.',
    }),
    ApiParam({ name: 'dimensionId', description: 'Dimension identifier' }),
    ApiResponse({ status: 200, description: 'Dimension removed.' }),
    ApiResponse({ status: 409, description: 'In use by variants.' }),
  );
}

export function ApiListOfferingAttributes() {
  return applyDecorators(
    ApiOperation({
      summary: 'List an offering’s attributes',
      description: 'Attributes with their values, in the order a storefront renders them.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: [OfferingAttributeResponseDto], description: 'Attributes retrieved.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiCreateOfferingAttribute() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a custom attribute',
      description:
        'Appends an empty attribute defined inline. Its values are set through the values endpoint, and which of them a variant carries is set on the variant.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 201, type: OfferingAttributeResponseDto, description: 'Attribute added.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiCreateOfferingAttributeWithValuesAndTemplate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an attribute from a template',
      description:
        'Appends an attribute seeded from a template — its code, name and values are copied server-side, so the request carries only the template reference. The copy keeps no link back, so editing the template later never reshapes the offering.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 201, type: OfferingAttributeResponseDto, description: 'Attribute added from template.' }),
    ApiResponse({ status: 400, description: 'Template has no values.' }),
    ApiResponse(NOT_FOUND),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiUpsertOfferingAttributeValues() {
  return applyDecorators(
    ApiOperation({
      summary: "Set an attribute's values",
      description:
        'Replaces the value set. Values already carried by a variant cannot be dropped — the variant holds a foreign key to them.',
    }),
    ApiParam({ name: 'attributeId', description: 'Attribute identifier' }),
    ApiResponse({ status: 200, description: 'Values saved.' }),
    ApiResponse({ status: 400, description: 'Duplicate value code.' }),
    ApiResponse({ status: 409, description: 'A value in use by existing variants was removed.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiReorderOfferingAttributes() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder attributes',
      description:
        'Sets the order a storefront renders these filter groups in. Nothing derived is stored, so this is always allowed.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Order updated.' }),
    ApiResponse({ status: 400, description: "The list does not match the offering's attributes." }),
    ApiResponse({ status: 409, description: 'Variants exist, so the order is locked.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiDeleteOfferingAttribute() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove an attribute',
      description: 'Refused while any variant holds one of its values.',
    }),
    ApiParam({ name: 'attributeId', description: 'Attribute identifier' }),
    ApiResponse({ status: 200, description: 'Attribute removed.' }),
    ApiResponse({ status: 409, description: 'In use by variants.' }),
  );
}

export function ApiOfferingVariantsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Offering variants data table',
      description: "One page of an offering's variants, merged with the caller's saved table view state.",
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OfferingVariantTableResponseDto, description: 'Variants page retrieved.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiPreviewOfferingVariantCombinations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Preview variant combinations',
      description:
        'Returns every combination the selected values produce, each with the code and name it would be created under, and a flag for the ones a variant already carries. Read-only — nothing is created.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Combinations resolved.', type: VariantCombinationsResponseDto }),
    ApiResponse({ status: 400, description: 'A selected value does not belong to this offering.' }),
  );
}

export function ApiGenerateOfferingVariants() {
  return applyDecorators(
    ApiOperation({
      summary: 'Generate variants',
      description:
        'Creates every selected combination that does not already exist. Additive — a combination left out is never deleted. Each variant’s code is derived from the offering code plus one value code per dimension, so it is unique by construction.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Variants generated.' }),
    ApiResponse({ status: 400, description: 'Incomplete combination.' }),
    ApiResponse({ status: 409, description: 'The offering has no dimensions.' }),
  );
}

export function ApiCreateOfferingVariant() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a single variant', description: 'One explicit combination.' }),
    ApiParam(ID),
    ApiResponse({ status: 201, type: OfferingVariantResponseDto, description: 'Variant created.' }),
    ApiResponse({ status: 409, description: 'That combination already exists.' }),
  );
}

export function ApiGetOfferingVariant() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a variant',
      description: 'One variant with its dimension values and bill of materials.',
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, type: OfferingVariantResponseDto, description: 'Variant retrieved.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiFindOfferingVariantCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a variant's bill-of-materials lines",
      description: "One count per tab of the variant's detail page, so each tab can show how many rows it lists.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, type: OfferingVariantCountsResponseDto }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiUpdateOfferingVariant() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a variant',
      description: 'Activation is refused until the bill of materials satisfies the offering’s fulfilment type.',
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Variant updated.' }),
    ApiResponse({ status: 409, description: 'Bill of materials does not allow activation.' }),
  );
}

export function ApiExportOfferings() {
  return applyDecorators(
    ApiOperation({ summary: 'Download every reachable offering as a file' }),
    ApiParam({ name: 'format', enum: ['xlsx', 'xls', 'csv', 'tsv', 'ods'] }),
    ApiResponse({ status: 200, description: 'File stream.' }),
  );
}

export function ApiExportOfferingVariants() {
  return applyDecorators(
    ApiOperation({ summary: "Download one offering's variants as a file" }),
    ApiParam(ID),
    ApiParam({ name: 'format', enum: ['xlsx', 'xls', 'csv', 'tsv', 'ods'] }),
    ApiResponse({ status: 200, description: 'File stream.' }),
  );
}

export function ApiBulkClearVariantsTaxClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Clear the tax class override on many variants',
      description: 'Each selected variant drops its override and follows the offering again.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Overrides cleared.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiBulkSetVariantsTaxClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Override or clear the tax class on many variants',
      description:
        'With a class, each selected variant is pinned to it. Without one, each drops its override and follows the offering again.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Tax class overridden.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiBulkSetVariantsStatus() {
  return applyDecorators(
    ApiOperation({
      summary: 'Mark many variants active or inactive',
      description: 'All or nothing — refused unless every selected variant satisfies the offering’s BOM rule.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Variant activation changed.' }),
    ApiResponse({ status: 409, description: 'Some of them have no bill of materials.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiDeleteOfferingVariant() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a variant' }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Variant deleted.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiBulkDeleteVariants() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete many variants',
      description:
        'Deletes the selected variants of one offering. Refused whole, naming each variant, while one is no longer in the offering or a checkout still to become an order holds it. Order lines keep their own copy, so a variant that was ordered can still go.',
    }),
    ApiParam(ID),
    ApiBody({ type: BulkDeleteVariantsDto }),
    ApiResponse({ status: 200, description: 'Variants deleted.', type: SuccessResponseDto }),
    ApiResponse({
      status: 409,
      description: 'A selected variant is no longer in the offering or is held by a checkout.',
    }),
    ApiResponse(NOT_OWNED),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiCreateVariantInventoryItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create the inventory item a variant resolves to',
      description:
        "Creates an inventory item carrying this variant's code and links it as the variant's single bill-of-materials line. STOCK offerings only — every other fulfilment type resolves to components that are stocked in their own right, so there is nothing to create.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 201, type: CreatedVariantInventoryItemResponseDto, description: 'Item created and linked.' }),
    ApiResponse({
      status: 409,
      description: 'An inventory item already carries that SKU, or the offering is not STOCK.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiAddSuggestedComponent() {
  return applyDecorators(
    ApiOperation({
      summary: "Link the item carrying this variant's code",
      description:
        "Adds the inventory item whose SKU equals this variant's code, at quantity 1 in that item's own stocking unit. The item is resolved server-side from that code, so the request names none — this cannot be used to link an arbitrary item under a narrower grant than editing the bill of materials.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Component linked.' }),
    ApiResponse({ status: 409, description: 'No inventory item carries that SKU, or it is already a component.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiVariantBom() {
  return applyDecorators(
    ApiOperation({
      summary: "A variant's bill of materials",
      description:
        "The components, plus the inventory item already carrying this variant's code when one exists. Read on its own because only the bill-of-materials view needs either.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant ID' }),
    ApiResponse({ status: 200, description: 'Components and suggestion', type: VariantBomResponseDto }),
  );
}

export function ApiAddBomLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add one component',
      description:
        "Adds a single line to a variant's bill of materials. The fulfilment type's maximum is checked against what is already stored, so concurrent adds cannot both slip past it.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 201, description: 'Component added.' }),
    ApiResponse({ status: 409, description: 'Already at the maximum, or that item and unit are already a component.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiUpdateBomLine() {
  return applyDecorators(
    ApiOperation({ summary: 'Re-quantify a component', description: "Changes one line's quantity or unit." }),
    ApiParam({ name: 'lineId', description: 'Bill-of-materials line identifier' }),
    ApiResponse({ status: 200, description: 'Component updated.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiDeleteBomLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a component',
      description:
        "Removes one line. If that drops the variant below its fulfilment type's minimum it is deactivated rather than left available with nothing behind it.",
    }),
    ApiParam({ name: 'lineId', description: 'Bill-of-materials line identifier' }),
    ApiResponse({ status: 200, description: 'Component removed.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetOfferingTaxClass() {
  return applyDecorators(
    ApiOperation({
      summary: "Set an offering's tax class",
      description:
        'Applies the tax class to the offering and cascades it to every variant that has not pinned its own. The response reports how many were updated and how many kept an override.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Tax class applied.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiBulkSetVariantsAttribute() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set one attribute across many variants',
      description:
        "Replaces only the named attribute's values on every selected variant, leaving their other attributes alone. " +
        'An empty value list clears the attribute across the selection.',
    }),
    ApiParam({ name: 'id', description: 'Offering identifier' }),
    ApiResponse({ status: 200, description: 'Attribute set.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetVariantAttributes() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a variant's attributes",
      description:
        'Replaces every attribute value this variant carries. Attributes sit outside the combination matrix, so the ' +
        'The code and the variant matrix are untouched. An empty list clears them.',
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Attributes set.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetVariantTaxClass() {
  return applyDecorators(
    ApiOperation({
      summary: "Pin a variant's own tax class",
      description: "Overrides the offering's tax class for this variant, exempting it from future cascades.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Tax class overridden.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiClearVariantTaxClass() {
  return applyDecorators(
    ApiOperation({
      summary: "Drop a variant's tax class override",
      description: "Resynchronises the variant with its offering's tax class and re-enrolls it in future cascades.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Override cleared.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetOfferingFulfilment() {
  return applyDecorators(
    ApiOperation({
      summary: "Change an offering's fulfilment type",
      description:
        'Cascades to every variant that has not pinned its own. Refused when any of those variants holds a bill of materials the new type forbids, so the offering never half-changes.',
    }),
    ApiParam({ name: 'id', description: 'Offering identifier' }),
    ApiResponse({ status: 200, description: 'Fulfilment type updated.' }),
    ApiResponse({ status: 409, description: 'Variants hold components the new type forbids.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetVariantFulfilment() {
  return applyDecorators(
    ApiOperation({
      summary: "Pin a variant's own fulfilment type",
      description:
        "Overrides the offering's type for this variant — a variety pack inside a stock offering is composite. Exempts it from future cascades.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Fulfilment type overridden.' }),
    ApiResponse({ status: 409, description: 'Its components do not fit the new type.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiClearVariantFulfilment() {
  return applyDecorators(
    ApiOperation({
      summary: "Drop a variant's fulfilment override",
      description: "Resynchronises the variant with its offering's type and re-enrolls it in future cascades.",
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, description: 'Override cleared.' }),
    ApiResponse({ status: 409, description: "Its components do not fit the offering's type." }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiUpdateOfferingDimension() {
  return applyDecorators(
    ApiOperation({
      summary: 'Rename a dimension',
      description:
        'Changes the label only. The code is fixed once the dimension exists, because it is a segment of every code derived from it.',
    }),
    ApiParam({ name: 'dimensionId', description: 'Dimension identifier' }),
    ApiResponse({ status: 200, description: 'Dimension renamed.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiUpdateOfferingAttribute() {
  return applyDecorators(
    ApiOperation({
      summary: 'Rename an attribute',
      description:
        'Changes the label only. The code is fixed once the attribute exists, because a storefront filters on it.',
    }),
    ApiParam({ name: 'attributeId', description: 'Attribute identifier' }),
    ApiResponse({ status: 200, description: 'Attribute renamed.' }),
    ApiResponse(NOT_OWNED),
  );
}

export function ApiOfferingChannels() {
  return applyDecorators(
    ApiOperation({
      summary: 'Where this offering sells',
      description:
        'Grouped by channel type, a row per app or till whose channel carries any of this offering’s variants. Each target resolves to the most specific channel covering it — its own override, else the default it inherits — so a target is always one app or one till, never a catch-all. Each row says what that target’s catalog carries of this offering and how much of it the target offers. No storefront is asked anything here.',
    }),
    ApiParam(OFFERING_ID),
    ApiResponse({ status: 200, type: [OfferingChannelTypeResponseDto] }),
  );
}

export function ApiChannelVariants() {
  return applyDecorators(
    ApiOperation({
      summary: 'This offering’s variants as one channel sees them',
      description:
        'The Variants table with the same columns and saved view, plus what this channel carries, what is available on it, and — where the channel names a storefront app — whether a page exists and whether an editor called it finished. The page columns are null for a channel with no storefront, and only the requested page’s codes are asked about.',
    }),
    ApiParam(OFFERING_ID),
    ApiParam(CHANNEL_TYPE),
    ApiParam(TARGET_ID),
    ApiResponse({ status: 200, type: ChannelVariantPagesTableResponseDto }),
    ApiResponse({ status: 400, description: 'Unknown channel type.' }),
  );
}

export function ApiSetTargetAvailability() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set a variant’s availability on one channel',
      description:
        'Making a variant unavailable writes an outright exclusion for every listing it has in that channel’s catalog, which is what a storefront reads to decide it cannot sell it. A per-currency exclusion is left alone — that belongs to the channel’s Prices tab. A channel set by a wider workspace is refused, because the row was not set here.',
    }),
    ApiParam(CHANNEL_TYPE),
    ApiParam(TARGET_ID),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Unknown channel type.' }),
    ApiResponse({ status: 409, description: 'Set by a wider scope, or the variant is not in this catalog.' }),
  );
}

export function ApiCreateChannelPages() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create pages on the storefront behind one channel',
      description:
        'Idempotent by code: codes the storefront already has come back as skipped, so a retry after a timeout is safe. A page the storefront had marked removed is revived, keeping everything written on it. The page name comes from the offering, not the caller. Refused when the channel names no storefront app.',
    }),
    ApiParam(OFFERING_ID),
    ApiParam(CHANNEL_TYPE),
    ApiParam(TARGET_ID),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Unknown channel type, or a code that is not a variant of this offering.',
    }),
    ApiResponse({ status: 409, description: 'This channel names no storefront app.' }),
    ApiResponse({ status: 502, description: 'The storefront refused every page it was asked to create.' }),
  );
}
