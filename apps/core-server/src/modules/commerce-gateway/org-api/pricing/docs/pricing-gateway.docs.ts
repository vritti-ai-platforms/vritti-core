import { CreatePriceElementDto } from '@commerce/pricing/dto/request/create-price-element.dto';
import { CreatePriceListDto } from '@commerce/pricing/dto/request/create-price-list.dto';
import { CreatePriceSearchSequenceDto } from '@commerce/pricing/dto/request/create-price-search-sequence.dto';
import { CreatePricingSchemeDto } from '@commerce/pricing/dto/request/create-pricing-scheme.dto';
import { SetPricingActiveDto } from '@commerce/pricing/dto/request/set-pricing-active.dto';
import { UpdatePriceElementDto } from '@commerce/pricing/dto/request/update-price-element.dto';
import { UpdatePriceListDto } from '@commerce/pricing/dto/request/update-price-list.dto';
import { UpdatePriceSearchSequenceDto } from '@commerce/pricing/dto/request/update-price-search-sequence.dto';
import { UpdatePricingSchemeDto } from '@commerce/pricing/dto/request/update-pricing-scheme.dto';
import { PriceElementResponseDto } from '@commerce/pricing/dto/response/price-element-response.dto';
import { PriceElementTableResponseDto } from '@commerce/pricing/dto/response/price-element-table-response.dto';
import { PriceListResponseDto } from '@commerce/pricing/dto/response/price-list-response.dto';
import { PriceListTableResponseDto } from '@commerce/pricing/dto/response/price-list-table-response.dto';
import { PriceSearchSequenceResponseDto } from '@commerce/pricing/dto/response/price-search-sequence-response.dto';
import { PriceSearchSequenceTableResponseDto } from '@commerce/pricing/dto/response/price-search-sequence-table-response.dto';
import { PricingSchemeResponseDto } from '@commerce/pricing/dto/response/pricing-scheme-response.dto';
import { PricingSchemeTableResponseDto } from '@commerce/pricing/dto/response/pricing-scheme-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

const ID = { name: 'id', description: 'Record ID' };

export function ApiAddPricingStarterSetup() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add the starter pricing setup',
      description:
        'Creates the ready-made search sequence, price elements (Price, MRP, Cost, Trade discount, Markup) and pricing schemes (List pricing, Retail pricing, Cost plus pricing) that are missing, matched by code. Safe to repeat.',
    }),
    ApiResponse({ status: 200, description: 'Starter setup added, or already in place.' }),
  );
}

export function ApiCreatePriceList() {
  return applyDecorators(
    ApiOperation({ summary: 'Create a price list' }),
    ApiBody({ type: CreatePriceListDto }),
    ApiResponse({ status: 201, description: 'Price list created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 409, description: 'Its code or name is already in use.' }),
  );
}

export function ApiUpdatePriceList() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a price list' }),
    ApiParam(ID),
    ApiBody({ type: UpdatePriceListDto }),
    ApiResponse({ status: 200, description: 'Price list updated.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Price list not found.' }),
    ApiResponse({ status: 409, description: 'Its name is already in use.' }),
  );
}

export function ApiSetPriceListActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a price list' }),
    ApiParam(ID),
    ApiBody({ type: SetPricingActiveDto }),
    ApiResponse({ status: 200, description: 'Price list status changed.' }),
    ApiResponse({ status: 404, description: 'Price list not found.' }),
  );
}

export function ApiFindPriceListById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a price list' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: PriceListResponseDto }),
    ApiResponse({ status: 404, description: 'Price list not found.' }),
  );
}

export function ApiFindPriceListsForTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Price lists table',
      description:
        'Every price list of the organization, filtered and sorted by the saved table state `commerce-org-price-lists`.',
    }),
    ApiResponse({ status: 200, type: PriceListTableResponseDto }),
  );
}

export function ApiDeletePriceList() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a price list' }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Price list deleted.' }),
    ApiResponse({ status: 404, description: 'Price list not found.' }),
    ApiResponse({ status: 409, description: 'It is still in use.' }),
  );
}

export function ApiCreatePriceSearchSequence() {
  return applyDecorators(
    ApiOperation({ summary: 'Create a search sequence' }),
    ApiBody({ type: CreatePriceSearchSequenceDto }),
    ApiResponse({ status: 201, description: 'Search sequence created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 409, description: 'Its code or name is already in use.' }),
  );
}

export function ApiUpdatePriceSearchSequence() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a search sequence' }),
    ApiParam(ID),
    ApiBody({ type: UpdatePriceSearchSequenceDto }),
    ApiResponse({ status: 200, description: 'Search sequence updated.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Search sequence not found.' }),
    ApiResponse({ status: 409, description: 'Its name is already in use.' }),
  );
}

export function ApiFindPriceSearchSequenceById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a search sequence' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: PriceSearchSequenceResponseDto }),
    ApiResponse({ status: 404, description: 'Search sequence not found.' }),
  );
}

export function ApiFindPriceSearchSequencesForTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Search sequences table',
      description:
        'Every search sequence of the organization, filtered and sorted by the saved table state `commerce-org-price-search-sequences`.',
    }),
    ApiResponse({ status: 200, type: PriceSearchSequenceTableResponseDto }),
  );
}

export function ApiDeletePriceSearchSequence() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a search sequence' }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Search sequence deleted.' }),
    ApiResponse({ status: 404, description: 'Search sequence not found.' }),
    ApiResponse({ status: 409, description: 'It is still in use.' }),
  );
}

export function ApiCreatePriceElement() {
  return applyDecorators(
    ApiOperation({ summary: 'Create a price element' }),
    ApiBody({ type: CreatePriceElementDto }),
    ApiResponse({ status: 201, description: 'Price element created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 409, description: 'Its code or name is already in use.' }),
  );
}

export function ApiUpdatePriceElement() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a price element' }),
    ApiParam(ID),
    ApiBody({ type: UpdatePriceElementDto }),
    ApiResponse({ status: 200, description: 'Price element updated.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Price element not found.' }),
    ApiResponse({ status: 409, description: 'Its name is already in use.' }),
  );
}

export function ApiSetPriceElementActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a price element' }),
    ApiParam(ID),
    ApiBody({ type: SetPricingActiveDto }),
    ApiResponse({ status: 200, description: 'Price element status changed.' }),
    ApiResponse({ status: 404, description: 'Price element not found.' }),
  );
}

export function ApiFindPriceElementById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a price element' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: PriceElementResponseDto }),
    ApiResponse({ status: 404, description: 'Price element not found.' }),
  );
}

export function ApiFindPriceElementsForTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Price elements table',
      description:
        'Every price element of the organization, filtered and sorted by the saved table state `commerce-org-price-elements`.',
    }),
    ApiResponse({ status: 200, type: PriceElementTableResponseDto }),
  );
}

export function ApiDeletePriceElement() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a price element' }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Price element deleted.' }),
    ApiResponse({ status: 404, description: 'Price element not found.' }),
    ApiResponse({ status: 409, description: 'It is still in use.' }),
  );
}

export function ApiCreatePricingScheme() {
  return applyDecorators(
    ApiOperation({ summary: 'Create a pricing scheme' }),
    ApiBody({ type: CreatePricingSchemeDto }),
    ApiResponse({ status: 201, description: 'Pricing scheme created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 409, description: 'Its code or name is already in use.' }),
  );
}

export function ApiUpdatePricingScheme() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a pricing scheme' }),
    ApiParam(ID),
    ApiBody({ type: UpdatePricingSchemeDto }),
    ApiResponse({ status: 200, description: 'Pricing scheme updated.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Pricing scheme not found.' }),
    ApiResponse({ status: 409, description: 'Its name is already in use.' }),
  );
}

export function ApiSetPricingSchemeActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or deactivate a pricing scheme' }),
    ApiParam(ID),
    ApiBody({ type: SetPricingActiveDto }),
    ApiResponse({ status: 200, description: 'Pricing scheme status changed.' }),
    ApiResponse({ status: 404, description: 'Pricing scheme not found.' }),
  );
}

export function ApiFindPricingSchemeById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a pricing scheme' }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: PricingSchemeResponseDto }),
    ApiResponse({ status: 404, description: 'Pricing scheme not found.' }),
  );
}

export function ApiFindPricingSchemesForTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Pricing schemes table',
      description:
        'Every pricing scheme of the organization, filtered and sorted by the saved table state `commerce-org-pricing-schemes`.',
    }),
    ApiResponse({ status: 200, type: PricingSchemeTableResponseDto }),
  );
}

export function ApiDeletePricingScheme() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a pricing scheme' }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Pricing scheme deleted.' }),
    ApiResponse({ status: 404, description: 'Pricing scheme not found.' }),
    ApiResponse({ status: 409, description: 'It is still in use.' }),
  );
}
