import { CreateEWayBillThresholdDto } from '@commerce/e-way-bill-thresholds/dto/request/create-e-way-bill-threshold.dto';
import { UpdateEWayBillThresholdDto } from '@commerce/e-way-bill-thresholds/dto/request/update-e-way-bill-threshold.dto';
import {
  CreatedEWayBillThresholdResponseDto,
  EWayBillThresholdDefaultResponseDto,
} from '@commerce/e-way-bill-thresholds/dto/response/e-way-bill-threshold-response.dto';
import { EWayBillThresholdTableResponseDto } from '@commerce/e-way-bill-thresholds/dto/response/e-way-bill-threshold-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const thresholdId = ApiParam({ name: 'id', description: 'E-way bill threshold ID' });

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a state's e-way bill threshold",
      description:
        'Sets the consignment value from which a stock transfer sent from the state needs an e-way bill, in place of the statutory default.',
    }),
    ApiBody({ type: CreateEWayBillThresholdDto }),
    ApiResponse({ status: 201, description: 'Threshold set.', type: CreatedEWayBillThresholdResponseDto }),
    ApiResponse({ status: 400, description: 'The state is not a tax jurisdiction, or the amount is invalid.' }),
    ApiResponse({ status: 409, description: 'The state already has its own threshold.' }),
  );
}

export function ApiUpdate() {
  return applyDecorators(
    ApiOperation({ summary: "Change a state's e-way bill threshold" }),
    thresholdId,
    ApiBody({ type: UpdateEWayBillThresholdDto }),
    ApiResponse({ status: 200, description: 'Threshold changed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Threshold not found.' }),
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List e-way bill thresholds',
      description: "Returns a page of the states with their own threshold, using the user's saved table state.",
    }),
    ApiResponse({ status: 200, description: 'Thresholds retrieved.', type: EWayBillThresholdTableResponseDto }),
  );
}

export function ApiFindDefault() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the default e-way bill threshold',
      description: 'Returns the statutory threshold that applies in a state without its own.',
    }),
    ApiResponse({ status: 200, description: 'Default retrieved.', type: EWayBillThresholdDefaultResponseDto }),
  );
}

export function ApiDelete() {
  return applyDecorators(
    ApiOperation({
      summary: "Remove a state's e-way bill threshold",
      description: 'Removes the state’s own threshold, so the statutory default applies there again.',
    }),
    thresholdId,
    ApiResponse({ status: 200, description: 'Threshold removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Threshold not found.' }),
  );
}
