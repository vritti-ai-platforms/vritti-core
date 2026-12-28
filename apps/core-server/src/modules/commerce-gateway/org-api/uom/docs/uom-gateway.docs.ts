import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreateUomDto } from '@commerce/uom/dto/request/create-uom.dto';
import { CreateUomMeasureDto } from '@commerce/uom/dto/request/create-uom-measure.dto';
import { UpdateUomDto } from '@commerce/uom/dto/request/update-uom.dto';
import { UpdateUomMeasureDto } from '@commerce/uom/dto/request/update-uom-measure.dto';
import { UomMeasureResponseDto } from '@commerce/uom/dto/response/uom-measure-response.dto';
import { UomResponseDto } from '@commerce/uom/dto/response/uom-response.dto';
import { UomTableResponseDto } from '@commerce/uom/dto/response/uom-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const UOM_ID = { name: 'id', description: 'Unit ID' };
const MEASURE_ID = { name: 'id', description: "ID of one of the organization's own measures" };
const UN_CODE = { name: 'unCode', description: "The standard unit's code", example: 'KGM' };

export function ApiCreateUom() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a unit',
      description:
        "Adds a unit of the organization's own to a measure or to the packing units. A unit the standard list already has is refused; turn it on instead.",
    }),
    ApiBody({ type: CreateUomDto }),
    ApiResponse({ status: 201, type: UomResponseDto }),
    ApiResponse({ status: 400, description: 'The unit is in the standard list, or its size or symbol is not valid.' }),
  );
}

export function ApiCreateUomMeasure() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a measure',
      description:
        "Adds a measure of the organization's own, such as Hardness, for units the standard list has none for.",
    }),
    ApiBody({ type: CreateUomMeasureDto }),
    ApiResponse({ status: 201, type: UomMeasureResponseDto }),
    ApiResponse({ status: 409, description: 'A measure of that name already exists.' }),
  );
}

export function ApiUpdateUom() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change a unit',
      description:
        "Changes an own unit's name, symbol, code and, while nothing uses it, size; and any unit's decimals. Lowering the decimals is refused while recorded quantities need more, naming where.",
    }),
    ApiParam(UOM_ID),
    ApiBody({ type: UpdateUomDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Unit not found.' }),
    ApiResponse({ status: 409, description: 'The unit is in use, or its symbol is taken.' }),
  );
}

export function ApiUpdateUomMeasure() {
  return applyDecorators(
    ApiOperation({ summary: 'Rename a measure' }),
    ApiParam(MEASURE_ID),
    ApiBody({ type: UpdateUomMeasureDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Measure not found.' }),
  );
}

export function ApiTurnOnUom() {
  return applyDecorators(
    ApiOperation({
      summary: 'Turn a standard unit on',
      description:
        "Gives the organization a unit of the standard list, with its measure and that measure's main unit when it has none yet. An own unit of the same name or symbol and size becomes the standard one and keeps everything that uses it; one of another size is in the way.",
    }),
    ApiParam(UN_CODE),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'No such unit in the standard list.' }),
    ApiResponse({ status: 409, description: 'An own unit of another size has its name or symbol.' }),
  );
}

export function ApiTurnOffUom() {
  return applyDecorators(
    ApiOperation({
      summary: 'Turn a standard unit off',
      description: 'Takes the unit away again; its measure goes with its last unit. Refused while anything uses it.',
    }),
    ApiParam(UN_CODE),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 409, description: 'The unit is in use, or other units are sized in it.' }),
  );
}

export function ApiFindForTableMeasureUnits() {
  return applyDecorators(
    ApiOperation({
      summary: 'Units table of a measure',
      description:
        'The units of a measure the organization has and those of the standard list it can turn on (id null), in the order of the list with its own units last. Paging, search, sorting and filters come from the saved table state (commerce-org-uom-measure-{measure}-units).',
    }),
    ApiParam({ name: 'measure', description: "The measure's key: a standard code, or an own measure's id" }),
    ApiResponse({ status: 200, type: UomTableResponseDto }),
    ApiResponse({ status: 404, description: 'Measure not found.' }),
  );
}

export function ApiFindForTablePackingUnits() {
  return applyDecorators(
    ApiOperation({
      summary: 'Packing units table',
      description:
        'The packing units the organization has and those of the standard list it can turn on (id null). Paging, search, sorting and filters come from the saved table state (commerce-org-uom-packing-units).',
    }),
    ApiResponse({ status: 200, type: UomTableResponseDto }),
  );
}

export function ApiListUomMeasures() {
  return applyDecorators(
    ApiOperation({
      summary: 'List measures',
      description: "The standard list's measures and the organization's own, each with how many of its units are on.",
    }),
    ApiResponse({ status: 200, type: [UomMeasureResponseDto] }),
  );
}

export function ApiFindUomActivities() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the units of measure activity',
      description:
        "Returns the newest activities on every unit and measure and who did each, as the user's saved context asks (context state, slug commerce-org-uom-activity): the newest 50 before the point the feed jumped to (a createdAt lt condition; none means now), or with lastId and limit the next older ones. Each activity names its record as it was then, so a deleted unit's activity still reads.",
    }),
    ApiResponse({ status: 200, description: 'Activity retrieved.', type: ActivityPageResponseDto }),
  );
}

export function ApiFindUomActivityCalendar() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the units of measure activity calendar',
      description:
        'Returns the first and last activity in the saved filters and the activities counted on the clock of the time zone asked for: by the hour when the history spans under 3 days (HOURS), by the day up to 40 days (DAYS), otherwise by the day over one year (YEAR: the year asked for, else the last activity’s). Only hours or days holding activity are listed; view is NONE while there is none.',
    }),
    ApiResponse({ status: 200, description: 'Calendar retrieved.', type: ActivityCalendarResponseDto }),
  );
}

export function ApiDeleteUom() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete an own unit', description: 'Refused while anything uses it.' }),
    ApiParam(UOM_ID),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Unit not found.' }),
    ApiResponse({ status: 409, description: 'The unit is in use.' }),
  );
}

export function ApiDeleteUomMeasure() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete an own measure', description: 'Refused while it has units or anything uses it.' }),
    ApiParam(MEASURE_ID),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Measure not found.' }),
    ApiResponse({ status: 409, description: 'The measure is in use.' }),
  );
}
