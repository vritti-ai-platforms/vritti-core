import {
  CreateExchangeRateDto,
  CreateExchangeRateTypeDto,
  UpdateExchangeRateDto,
  UpdateExchangeRateSettingsDto,
  UpdateExchangeRateTypeDto,
} from '@commerce/exchange-rates/dto/request/exchange-rate.dto';
import {
  ExchangeRateSettingsResponseDto,
  ExchangeRateTableResponseDto,
  ExchangeRateTypeTableResponseDto,
} from '@commerce/exchange-rates/dto/response/exchange-rate-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateExchangeRate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an exchange rate',
      description:
        'Adds a rate of a rate type from a day on, as two whole numbers: fromUnits of one currency are worth toUnits of the other (100 USD = 8,325 INR). It holds until a later rate for the same pair starts. A type with a reference currency takes only rates against it; a two-way type keeps a pair in the direction it was first entered.',
    }),
    ApiBody({ type: CreateExchangeRateDto }),
    ApiResponse({ status: 201, description: 'Exchange rate added; data holds its id.' }),
    ApiResponse({ status: 400, description: 'The currencies are the same, or neither is the reference currency.' }),
    ApiResponse({ status: 404, description: 'Rate type not found.' }),
    ApiResponse({
      status: 409,
      description: 'A rate already starts that day, or the pair is kept the other way round.',
    }),
  );
}

export function ApiCreateExchangeRateType() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a rate type',
      description:
        "Creates a kind of rate the organization keeps (standard, bank selling, bank buying). The organization's first becomes the one purchasing, sales and invoices convert at.",
    }),
    ApiBody({ type: CreateExchangeRateTypeDto }),
    ApiResponse({ status: 201, description: 'Rate type created; data holds its id and code.' }),
    ApiResponse({ status: 409, description: 'Another rate type has the code or name.' }),
  );
}

export function ApiUpdateExchangeRate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Correct an exchange rate',
      description: 'Changes the two whole numbers of a rate; its type, currencies and first day stay.',
    }),
    ApiParam({ name: 'id', description: 'Exchange rate ID' }),
    ApiBody({ type: UpdateExchangeRateDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Exchange rate not found.' }),
  );
}

export function ApiUpdateExchangeRateType() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a rate type',
      description:
        'Renames a rate type and changes how its rates are read: two-way or as entered, and through a reference currency or pair by pair — as far as the rates it already has allow.',
    }),
    ApiParam({ name: 'id', description: 'Rate type ID' }),
    ApiBody({ type: UpdateExchangeRateTypeDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Rate type not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The name is taken, a pair is entered both ways, or some rates are not against the reference currency.',
    }),
  );
}

export function ApiUpdateExchangeRateSettings() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set the rate types documents convert at',
      description: 'Sets the rate type purchase documents, sales documents and invoices each convert at.',
    }),
    ApiBody({ type: UpdateExchangeRateSettingsDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Rate type not found.' }),
  );
}

export function ApiFindExchangeRatesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List exchange rates',
      description:
        "Returns one page of the organization's exchange rates, the latest first, each flagged when it is the one in force today for its type and pair, by the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: ExchangeRateTableResponseDto }),
  );
}

export function ApiFindExchangeRateTypesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List rate types',
      description:
        "Returns one page of the organization's rate types with how many rates each has and which documents convert at it, by the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: ExchangeRateTypeTableResponseDto }),
  );
}

export function ApiFindExchangeRateSettings() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the rate types documents convert at',
      description:
        'Returns the rate type of purchasing, sales, invoices and customs; null until the organization has a rate type.',
    }),
    ApiResponse({ status: 200, type: ExchangeRateSettingsResponseDto }),
  );
}

export function ApiDeleteExchangeRate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete an exchange rate',
      description: 'Deletes a rate; the one before it for the same pair applies again.',
    }),
    ApiParam({ name: 'id', description: 'Exchange rate ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Exchange rate not found.' }),
  );
}

export function ApiDeleteExchangeRateType() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a rate type',
      description:
        'Deletes a rate type that has no rates and that no kind of document converts at, unless it is the last one.',
    }),
    ApiParam({ name: 'id', description: 'Rate type ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Rate type not found.' }),
    ApiResponse({ status: 409, description: 'The rate type has rates, or documents convert at it.' }),
  );
}
