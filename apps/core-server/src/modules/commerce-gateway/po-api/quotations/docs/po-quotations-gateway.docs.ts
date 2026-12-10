import { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import { PostSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/post-supplier-quotation.dto';
import { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
import { CreatedSupplierQuotationResponseDto } from '@commerce/supplier-quotations/dto/response/created-supplier-quotation-response.dto';
import { QuotationPostingOptionsResponseDto } from '@commerce/supplier-quotations/dto/response/quotation-posting-options-response.dto';
import { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
import { SupplierQuotationPostingChangeTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-posting-change-table-response.dto';
import { SupplierQuotationDetailResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-response.dto';
import { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const QUOTATION_PARAM = ApiParam({ name: 'id', description: 'Quotation ID' });
const ITEM_PARAM = ApiParam({ name: 'itemId', description: 'Quotation line ID' });

export function ApiCreatePoQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Record a quotation',
      description:
        "Records a supplier's quotation as a draft of the purchasing organization, in one of the currencies it orders from the supplier in (its order currency when none is given).",
    }),
    ApiBody({ type: CreateSupplierQuotationDto }),
    ApiResponse({
      status: 201,
      description: 'Quotation recorded as a draft.',
      type: CreatedSupplierQuotationResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        'Validation failed, the supplier is not enrolled in the purchasing organization, or the currency is not one of its order currencies.',
    }),
    ApiResponse({ status: 409, description: 'The supplier already has a quotation by this number here.' }),
  );
}

export function ApiAddPoQuotationItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a quotation line',
      description:
        "Adds a line to a draft quotation with the MRP it quotes, kept on the line; the item's MRPs gain it only when the quotation is posted. While the organization doesn't let the purchasing organization record MRPs, the MRP must be one the item has.",
    }),
    QUOTATION_PARAM,
    ApiBody({ type: AddSupplierQuotationItemDto }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The quotation is posted, or the unit or an amount is not allowed.' }),
    ApiResponse({ status: 409, description: 'The item is already on the quotation in this unit and MRP.' }),
  );
}

export function ApiUpdatePoQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: "Update a quotation's header",
      description:
        'The validity changes only while the quotation is a draft, the currency only while it also has no lines.',
    }),
    QUOTATION_PARAM,
    ApiBody({ type: UpdateSupplierQuotationDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The quotation is posted or has lines, or the currency is not an order currency.',
    }),
    ApiResponse({ status: 404, description: 'Quotation not found.' }),
  );
}

export function ApiUpdatePoQuotationItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a quotation line', description: 'Changes a line of a draft quotation.' }),
    QUOTATION_PARAM,
    ITEM_PARAM,
    ApiBody({ type: SupplierQuotationItemFieldsDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The quotation is posted, or an amount is not allowed.' }),
    ApiResponse({ status: 404, description: 'Quotation line not found.' }),
  );
}

export function ApiFindPoQuotationPostingOptions() {
  return applyDecorators(
    ApiOperation({
      summary: 'Where a quotation can be posted',
      description:
        "Whether the quotation's prices can be posted for every site and for each site of the purchasing organization, with the lines and problems that stop each: a line's unit, supplier item or MRP stop any posting; a price already starting that day stops posting where that price is.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: QuotationPostingOptionsResponseDto }),
    ApiResponse({ status: 404, description: 'Quotation not found.' }),
  );
}

export function ApiPostPoQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a quotation',
      description:
        "Posts the quotation as the purchasing organization's prices for the chosen sites, or for every site when none is chosen: every line becomes its price there from the quotation's start date, fitted before any later price, which it runs up to. The supplier item is created where missing and given the line's supplier code, and a quoted MRP the item lacks is recorded; each is noted so removing the posting can take it back.",
    }),
    QUOTATION_PARAM,
    ApiBody({ type: PostSupplierQuotationDto, required: false }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The quotation has no lines, a chosen site isn't the purchasing organization's, an item already has a price starting on its start date, or the supplier items or MRPs it needs can't be added by the purchasing organization.",
    }),
    ApiResponse({ status: 409, description: 'The quotation is already posted.' }),
  );
}

export function ApiFindPoQuotationById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a quotation',
      description:
        "Returns a quotation of the purchasing organization with its supplier, purchase and lines; while it's unposted, each line lists what stops it being posted.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: SupplierQuotationDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Quotation not found.' }),
  );
}

export function ApiFindPoQuotationsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List quotations',
      description:
        "Returns one page of the purchasing organization's quotations from every supplier by the user's saved table state, filterable by supplier, purchase and status.",
    }),
    ApiResponse({ status: 200, type: SupplierQuotationTableResponseDto }),
  );
}

export function ApiFindPoQuotationPostingChangesTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List what a quotation's posting did",
      description:
        "Returns one page of what the quotation's posting did by the user's saved table state: each price it wrote, at a site or for every site, beside a copy of the price it replaced there; each supplier item it added with its code; each supplier code it changed; and each MRP it recorded. Filterable by kind and site, searchable by item. Empty while the quotation is unposted.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: SupplierQuotationPostingChangeTableResponseDto }),
  );
}

export function ApiFindPoQuotationCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a quotation's lines and posting changes",
      description: "One count per list tab of the quotation's page, so each tab can show how many rows it lists.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: SupplierQuotationCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Quotation not found.' }),
  );
}

export function ApiDeletePoQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a quotation',
      description: "Deletes the quotation, removing its posting first as Remove a quotation's posting does.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Quotation not found.' }),
  );
}

export function ApiDeletePoQuotationItem() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a quotation line', description: 'Removes a line from a draft quotation.' }),
    QUOTATION_PARAM,
    ITEM_PARAM,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The quotation is posted.' }),
    ApiResponse({ status: 404, description: 'Quotation line not found.' }),
  );
}

export function ApiDeletePoQuotationPosting() {
  return applyDecorators(
    ApiOperation({
      summary: "Remove a quotation's posting",
      description:
        "Removes the quotation's posting as though it was never posted: its prices go and the ones they replaced return, supplier codes it set go back to what they were unless changed since, and the supplier items and MRPs it created are deleted unless anything in any workspace uses them by now; the message says how many were kept.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The quotation is not posted.' }),
  );
}
