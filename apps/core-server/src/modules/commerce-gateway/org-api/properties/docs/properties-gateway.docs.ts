import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreatePropertyDto } from '@commerce/properties/dto/request/create-property.dto';
import { SetPropertyActiveDto } from '@commerce/properties/dto/request/set-property-active.dto';
import { SetPropertyAllowedNumbersDto } from '@commerce/properties/dto/request/set-property-allowed-numbers.dto';
import { UpdatePropertyDto } from '@commerce/properties/dto/request/update-property.dto';
import { UpsertPropertyValuesDto } from '@commerce/properties/dto/request/upsert-property-values.dto';
import { PropertyResponseDto } from '@commerce/properties/dto/response/property-response.dto';
import { PropertyTableResponseDto } from '@commerce/properties/dto/response/property-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const PROPERTY_ID = { name: 'id', description: 'Property ID' };

export function ApiCreateProperty() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a property',
      description:
        'A typed fact about a product, defined once for the organization: free text, a number (optionally measured in a physical unit group), a boolean, a date or one of a value list. Categories and offerings pick it; an offering can also mark it as the property its variants are made from. A boolean gets its two values straight away; a value list gets its values through the values endpoint.',
    }),
    ApiBody({ type: CreatePropertyDto }),
    ApiResponse({ status: 201, description: 'Property created.' }),
    ApiResponse({
      status: 400,
      description:
        'A field that does not fit the type: a unit group or decimal places on a non-number, decimal places missing on a number, several values on a non-list, boolean labels missing or equal, or a unit group that is not physical.',
    }),
    ApiResponse({ status: 409, description: 'The name or the code is already used by another property.' }),
  );
}

export function ApiUpdateProperty() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a property',
      description:
        'Changes the name, description, decimal places, several-values switch or boolean labels. The type, code and unit group are fixed. A new name or label reaches every offering and variant using the property.',
    }),
    ApiParam(PROPERTY_ID),
    ApiBody({ type: UpdatePropertyDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Property not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The name is taken, fewer decimal places were asked for while values exist, or several values was turned off while offerings hold values.',
    }),
  );
}

export function ApiUpsertPropertyValues() {
  return applyDecorators(
    ApiOperation({
      summary: "Replace a value list property's values",
      description:
        'Sends the whole list in display order. Renaming a value reaches every offering and variant holding it. A value an offering or variant holds cannot be removed and keeps its code.',
    }),
    ApiParam(PROPERTY_ID),
    ApiBody({ type: UpsertPropertyValuesDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Not a value list, or a code or value named twice.' }),
    ApiResponse({ status: 409, description: 'A value in use was removed or given another code.' }),
  );
}

export function ApiSetPropertyAllowedNumbers() {
  return applyDecorators(
    ApiOperation({
      summary: 'Replace the numbers a number property offers',
      description:
        'Sends the whole list. Offerings pick from it, and each keeps its own copy of the number and unit it takes, so a later change to the list changes no offering or variant.',
    }),
    ApiParam(PROPERTY_ID),
    ApiBody({ type: SetPropertyAllowedNumbersDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Not a number property, a number named twice, a unit of another unit group, or no number listed.',
    }),
  );
}

export function ApiSetPropertyActive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Activate or deactivate a property',
      description:
        'An inactive property is no longer offered to categories and offerings; those already using it keep it. A value list needs at least one value to be activated.',
    }),
    ApiParam(PROPERTY_ID),
    ApiBody({ type: SetPropertyActiveDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
  );
}

export function ApiFindPropertyById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a property',
      description: "The property with its value list's entries in order and the numbers it offers.",
    }),
    ApiParam(PROPERTY_ID),
    ApiResponse({ status: 200, type: PropertyResponseDto }),
    ApiResponse({ status: 404, description: 'Property not found.' }),
  );
}

export function ApiFindForTableProperties() {
  return applyDecorators(
    ApiOperation({
      summary: 'Properties table',
      description:
        'Every property of the organization, active and inactive, with how many values it has and how many categories and offerings use it. Paging, sorting and filters come from the saved table state (commerce-org-properties).',
    }),
    ApiResponse({ status: 200, type: PropertyTableResponseDto }),
  );
}

export function ApiFindPropertiesActivities() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the properties activity',
      description:
        "Returns the newest activities on every property and who did each, as the user's saved context asks (context state, slug commerce-org-properties-activity): the newest 50 before the point the feed jumped to, or with lastId and limit the next older ones. Each activity names its property as it was then, so a deleted property's activity still reads.",
    }),
    ApiResponse({ status: 200, type: ActivityPageResponseDto }),
  );
}

export function ApiFindPropertiesActivityCalendar() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the properties activity calendar',
      description:
        'Returns the first and last activity in the saved filters and the activities counted by the hour, by the day or by the day over one year, on the clock of the time zone asked for.',
    }),
    ApiResponse({ status: 200, type: ActivityCalendarResponseDto }),
  );
}

export function ApiFindPropertyActivities() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a property's activity",
      description:
        "Returns the newest activities on one property and who did each, as the user's saved context asks: the newest 50 before the point the feed jumped to, or with lastId and limit the next older ones.",
    }),
    ApiParam(PROPERTY_ID),
    ApiResponse({ status: 200, type: ActivityPageResponseDto }),
  );
}

export function ApiFindPropertyActivityCalendar() {
  return applyDecorators(
    ApiOperation({
      summary: "Get a property's activity calendar",
      description:
        'Returns the first and last activity on one property and its activities counted by the hour, by the day or by the day over one year, on the clock of the time zone asked for.',
    }),
    ApiParam(PROPERTY_ID),
    ApiResponse({ status: 200, type: ActivityCalendarResponseDto }),
  );
}

export function ApiDeleteProperty() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a property', description: 'Only a property nothing uses can be deleted.' }),
    ApiParam(PROPERTY_ID),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Property not found.' }),
    ApiResponse({ status: 409, description: 'A category, an offering or a variant uses the property.' }),
  );
}
