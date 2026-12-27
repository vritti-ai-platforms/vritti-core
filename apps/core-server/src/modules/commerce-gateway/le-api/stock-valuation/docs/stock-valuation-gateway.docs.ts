import {
  CreateValuationRunDto,
  UpdateValuationSettingsDto,
} from '@commerce/stock-valuation/dto/request/stock-valuation.dto';
import {
  ValuationRunItemTableResponseDto,
  ValuationRunResponseDto,
  ValuationRunTableResponseDto,
  ValuationSettingsResponseDto,
} from '@commerce/stock-valuation/dto/response/stock-valuation-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

export function ApiCreateValuationRun() {
  return applyDecorators(
    ApiOperation({
      summary: "Value a site's stock on hand",
      description:
        'Values everything the site holds now by the method and keeps the result beside what the books hold it at. First in, first out values the stock from the latest receipts back; lowest value takes the lower of the book value and the price each item was last received at. A run reports: it changes no price and posts nothing.',
    }),
    ApiBody({ type: CreateValuationRunDto }),
    ApiResponse({ status: 201, description: 'Valued.' }),
    ApiResponse({ status: 400, description: 'The site holds no stock, or invalid input.' }),
  );
}

export function ApiUpdateValuationSettings() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change how the legal entity values its stock',
      description:
        'The price control an item starts with when a site of the legal entity begins to carry it, and whether the legal entity reports first in, first out. Items its sites already carry keep how they are valued.',
    }),
    ApiBody({ type: UpdateValuationSettingsDto }),
    ApiResponse({ status: 200, description: 'Updated.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
  );
}

export function ApiFindByIdValuationRun() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a valuation run' }),
    ApiParam({ name: 'id', description: 'Valuation run ID' }),
    ApiResponse({ status: 200, type: ValuationRunResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiGetTableValuationRun() {
  return applyDecorators(
    ApiOperation({ summary: "The valuation runs of the legal entity's sites, latest first" }),
    ApiResponse({ status: 200, type: ValuationRunTableResponseDto }),
  );
}

export function ApiGetTableValuationRunItem() {
  return applyDecorators(
    ApiOperation({ summary: 'What a valuation run valued, item by item' }),
    ApiParam({ name: 'id', description: 'Valuation run ID' }),
    ApiResponse({ status: 200, type: ValuationRunItemTableResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiFindValuationSettings() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get how the legal entity values its stock',
      description: 'A legal entity that has saved nothing values new items at a moving average.',
    }),
    ApiResponse({ status: 200, type: ValuationSettingsResponseDto }),
  );
}
