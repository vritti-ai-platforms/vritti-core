import { CreatedVariantInventoryItemResponseDto } from '@commerce/offerings/dto/response/created-variant-inventory-item-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { BulkDeleteVariantsDto } from '../dto/request/bulk-delete-variants.dto';
import { OfferingCountsResponseDto } from '../dto/response/offering-counts-response.dto';
import { OfferingPropertyResponseDto } from '../dto/response/offering-property-response.dto';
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
    ApiOperation({
      summary: 'Get an offering',
      description: 'One offering with its variant option and variant counts.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OfferingResponseDto, description: 'Offering retrieved.' }),
    ApiResponse(NOT_FOUND),
    ApiResponse(UNAUTHORIZED),
  );
}

export function ApiFindOfferingCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count an offering's variant options and variants",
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
        'Creates every selected combination that does not already exist. Additive — a combination left out is never deleted. Each variant’s code is derived from the offering code plus one value code per variant option, so it is unique by construction.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Variants generated.' }),
    ApiResponse({ status: 400, description: 'Incomplete combination.' }),
    ApiResponse({ status: 409, description: 'The offering has no variant options.' }),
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
      description: 'One variant with the values it is made from and its bill of materials.',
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

export function ApiListOfferingProperties() {
  return applyDecorators(
    ApiOperation({
      summary: 'List an offering’s properties',
      description:
        'Every property the offering has: those of its category and of every category above it, then those chosen on the offering. Each carries the values the offering holds and whether its variants are made from it. Values held for a property the offering no longer has are not returned.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: [OfferingPropertyResponseDto], description: 'Properties retrieved.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiAddOfferingProperty() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a property to an offering',
      description:
        'Puts an active property directly on one offering. Refused when the offering already gets it from its category.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 201, description: 'Property added.' }),
    ApiResponse({ status: 409, description: 'The offering already has the property.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetOfferingPropertyValues() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set what an offering holds for a property',
      description:
        'Replaces the offering’s values of one property. Send the field that fits its type: valueIds for a value list, allowedNumberIds or numbers (each with a unit where the property measures in a unit group) for a number, dates, booleans or text. Only the entries of a value list are shared; every other value is kept on the offering itself. For a variant option, send every value the offering comes in; a value its variants are made from cannot be dropped.',
    }),
    ApiParam(ID),
    ApiParam({ name: 'propertyId', description: 'Property identifier' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'A value of the wrong kind, of another property, or more than one where the property holds one.',
    }),
    ApiResponse({ status: 409, description: 'A value used by existing variants was dropped.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetOfferingPropertyVariant() {
  return applyDecorators(
    ApiOperation({
      summary: 'Mark a property as a variant option',
      description:
        'Marks or unmarks a property the offering has as one its variants are made from. Free text and several-values properties cannot make variants. The mark cannot be taken off while variants hold values of the property.',
    }),
    ApiParam(ID),
    ApiParam({ name: 'propertyId', description: 'Property identifier' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'Variants are made from the property.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiReorderOfferingVariantOptions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reorder an offering’s variant options',
      description:
        'Sets the order variant options appear in, which is the order of the segments in a new variant’s code.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The list does not name every variant option exactly once.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiRemoveOfferingProperty() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a property from an offering',
      description:
        'Takes a property chosen on the offering off it. A property that comes from the category is removed there. The values the offering held stay stored and are shown again if the property comes back.',
    }),
    ApiParam(ID),
    ApiParam({ name: 'propertyId', description: 'Property identifier' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The property comes from the category, or variants hold values of it.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSetVariantPropertyValues() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set what a variant holds for a property',
      description:
        'Replaces the variant’s own values of one property its offering has and its variants are not made from. A variant with none shows the offering’s value. Sending nothing clears the variant’s own.',
    }),
    ApiParam({ name: 'variantId', description: 'Variant identifier' }),
    ApiParam({ name: 'propertyId', description: 'Property identifier' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiBulkSetVariantsPropertyValues() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set one property across many variants',
      description:
        'Replaces only the named property’s values on every selected variant, leaving what they hold for other properties alone. Sending nothing clears the property across the selection.',
    }),
    ApiParam(ID),
    ApiParam({ name: 'propertyId', description: 'Property identifier' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse(NOT_FOUND),
  );
}
