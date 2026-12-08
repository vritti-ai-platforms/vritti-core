import { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
import { CreatedSupplierQuotationResponseDto } from '@commerce/supplier-quotations/dto/response/created-supplier-quotation-response.dto';
import { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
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
      description: "Adds a line to a draft quotation, recording its MRP among the item's when new.",
    }),
    QUOTATION_PARAM,
    ApiBody({ type: AddSupplierQuotationItemDto }),
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The quotation is posted, or the unit or an amount is not allowed.' }),
    ApiResponse({ status: 409, description: 'The item is already on the quotation in this unit.' }),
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

export function ApiPostPoQuotation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a quotation',
      description:
        "Posts the quotation as the purchasing organization's prices for all its sites: every line becomes its price from the quotation's start date, the supplier item created where missing.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 201, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The quotation has no lines, or a price already starts on or after its start date.',
    }),
    ApiResponse({ status: 409, description: 'The quotation is already posted.' }),
  );
}

export function ApiFindPoQuotationById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a quotation',
      description: 'Returns a quotation of the purchasing organization with its supplier, purchase and lines.',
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

export function ApiFindPoQuotationCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a quotation's lines",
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
      description:
        'Deletes the quotation, removing its posting first with its prices, which restores the prices they replaced.',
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
        "Removes the quotation's posting as the purchasing organization's prices, as though it was never posted: its prices go and the ones they replaced return.",
    }),
    QUOTATION_PARAM,
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The quotation is not posted.' }),
  );
}
