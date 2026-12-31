import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CREATE_UOM_DTOS } from '@commerce/uom/dto/request/create-uom.dto';
import { CreateUomMeasureDto } from '@commerce/uom/dto/request/create-uom-measure.dto';
import { UpdateUomDto } from '@commerce/uom/dto/request/update-uom.dto';
import { UpdateUomMeasureDto } from '@commerce/uom/dto/request/update-uom-measure.dto';
import { UomMeasureResponseDto } from '@commerce/uom/dto/response/uom-measure-response.dto';
import { UomResponseDto } from '@commerce/uom/dto/response/uom-response.dto';
import { UomTableResponseDto } from '@commerce/uom/dto/response/uom-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { ApiDiscriminatedBody } from '@vritti/api-sdk/decorators';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const UOM_ID = { name: 'id', description: 'Unit ID' };
const MEASURE_ID = { name: 'id', description: "ID of one of the organization's own measures" };
const MEASURE_KEY = { name: 'measure', description: "The measure's key: a standard code, or an own measure's id" };

export function ApiCreateUom() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a unit',
      description:
        "Adds a unit of the standard list, or one of the organization's own to a measure or to the packing units. The measure's main unit is added too when it isn't there yet. A standard unit takes the place of an own one of the same name or symbol and size, keeping everything that uses it. An own unit the standard list already has is refused.",
    }),
    ApiDiscriminatedBody('kind', CREATE_UOM_DTOS),
    ApiResponse({ status: 201, type: UomResponseDto }),
    ApiResponse({ status: 404, description: 'No such unit in the standard list, or no such measure.' }),
    ApiResponse({
      status: 409,
      description: 'The symbol or code is taken, the list has the unit, or an own unit of another size is in the way.',
    }),
  );
}

export function ApiCreateUomMeasure() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a measure',
      description:
        "Adds a measure of the organization's own, such as Hardness, together with its main unit: the one every other unit of the measure is sized in. Nothing is added when either is refused.",
    }),
    ApiBody({ type: CreateUomMeasureDto }),
    ApiResponse({ status: 201, type: UomMeasureResponseDto }),
    ApiResponse({
      status: 409,
      description: "A measure of that name already exists, or the main unit's symbol or code is taken.",
    }),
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

export function ApiFindForTableMeasureUnits() {
  return applyDecorators(
    ApiOperation({
      summary: 'Units table of a measure',
      description:
        'The units of a measure the organization has and those of the standard list it can add (id null), in the order of the list with its own units last. Paging, search, sorting and filters come from the saved table state (commerce-org-uom-measure-{measure}-units, the measure in lowercase with hyphens).',
    }),
    ApiParam(MEASURE_KEY),
    ApiResponse({ status: 200, type: UomTableResponseDto }),
    ApiResponse({ status: 404, description: 'Measure not found.' }),
  );
}

export function ApiFindForTablePackingUnits() {
  return applyDecorators(
    ApiOperation({
      summary: 'Packing units table',
      description:
        'The packing units the organization has and those of the standard list it can add (id null). Paging, search, sorting and filters come from the saved table state (commerce-org-uom-packing-units).',
    }),
    ApiResponse({ status: 200, type: UomTableResponseDto }),
  );
}

export function ApiFindUomMeasureByKey() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a measure',
      description: "Returns a standard measure, on or off, or one of the organization's own.",
    }),
    ApiParam(MEASURE_KEY),
    ApiResponse({ status: 200, type: UomMeasureResponseDto }),
    ApiResponse({ status: 404, description: 'Measure not found.' }),
  );
}

export function ApiListUomMeasures() {
  return applyDecorators(
    ApiOperation({
      summary: 'List measures',
      description: "The standard list's measures and the organization's own, each with how many of its units are on.",
    }),
    ApiQuery({ name: 'search', required: false, description: 'Part of a measure name' }),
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
