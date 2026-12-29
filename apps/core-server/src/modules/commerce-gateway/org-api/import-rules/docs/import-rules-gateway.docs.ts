import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreateImportChargeDto, UpdateImportChargeDto } from '@commerce/import-rules/dto/request/import-charge.dto';
import { CreateImportTariffDto, UpdateImportTariffDto } from '@commerce/import-rules/dto/request/import-tariff.dto';
import {
  CreateImportValueRuleDto,
  UpdateImportValueRuleDto,
} from '@commerce/import-rules/dto/request/import-value-rule.dto';
import {
  ImportChargeTableResponseDto,
  ImportTariffTableResponseDto,
  ImportValueRuleTableResponseDto,
} from '@commerce/import-rules/dto/response/import-rule-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateImportCharge() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an import charge',
      description:
        'Adds a charge with its place in the order the country works them out in and what it is charged on: the customs value, the amounts of earlier charges, or both.',
    }),
    ApiBody({ type: CreateImportChargeDto }),
    ApiResponse({ status: 201, description: 'Added; data holds its id.' }),
    ApiResponse({
      status: 400,
      description: 'It is based on a charge of another country or one worked out later, or its limits do not fit.',
    }),
    ApiResponse({ status: 409, description: 'Another charge of the country has the code or the place.' }),
  );
}

export function ApiCreateImportTariff() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a tariff',
      description:
        'Adds a tariff of a charge. For goods, the tariff with the longest matching commodity code applies, then one for their country of origin, then the latest that has started.',
    }),
    ApiBody({ type: CreateImportTariffDto }),
    ApiResponse({ status: 201, description: 'Added; data holds its id.' }),
    ApiResponse({ status: 400, description: 'Its rate is not complete, or it ends before it starts.' }),
    ApiResponse({ status: 409, description: 'The charge has a tariff for these goods from that day.' }),
  );
}

export function ApiCreateImportValueRule() {
  return applyDecorators(
    ApiOperation({
      summary: "Add a country's customs value rule",
      description:
        'Sets whether a country counts freight and insurance in the customs value, and what it takes for one that is not known. One rule per country.',
    }),
    ApiBody({ type: CreateImportValueRuleDto }),
    ApiResponse({ status: 201, description: 'Added; data holds its id.' }),
    ApiResponse({ status: 409, description: 'The country already has its rule.' }),
  );
}

export function ApiUpdateImportCharge() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an import charge',
      description:
        'Changes a charge; its country and code stay. Assessed customs declarations keep what they were posted with.',
    }),
    ApiParam({ name: 'id', description: 'Import rule ID' }),
    ApiBody({ type: UpdateImportChargeDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
    ApiResponse({
      status: 400,
      description: 'It is based on a charge of another country or one worked out later, or its limits do not fit.',
    }),
    ApiResponse({ status: 409, description: 'Another charge of the country has the code or the place.' }),
  );
}

export function ApiUpdateImportTariff() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a tariff', description: 'Changes a tariff; its charge stays.' }),
    ApiParam({ name: 'id', description: 'Import rule ID' }),
    ApiBody({ type: UpdateImportTariffDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
    ApiResponse({ status: 400, description: 'Its rate is not complete, or it ends before it starts.' }),
    ApiResponse({ status: 409, description: 'The charge has a tariff for these goods from that day.' }),
  );
}

export function ApiUpdateImportValueRule() {
  return applyDecorators(
    ApiOperation({ summary: "Update a country's customs value rule", description: "Changes a country's rule." }),
    ApiParam({ name: 'id', description: 'Import rule ID' }),
    ApiBody({ type: UpdateImportValueRuleDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
    ApiResponse({ status: 409, description: 'The country already has its rule.' }),
  );
}

export function ApiFindImportChargesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List import charges',
      description:
        "Returns one page of import charges by country in the order they are worked out, by the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: ImportChargeTableResponseDto }),
  );
}

export function ApiFindImportTariffsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List tariffs',
      description:
        "Returns one page of tariffs by charge and commodity code, the latest first, by the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: ImportTariffTableResponseDto }),
  );
}

export function ApiFindImportValueRulesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List customs value rules',
      description: "Returns one page of the countries' rules by the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: ImportValueRuleTableResponseDto }),
  );
}

export function ApiFindImportRulesActivities() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the import rules activity',
      description:
        "Returns the newest activities on every charge, tariff and customs value rule and who did each, as the user's saved context asks (context state, slug commerce-org-import-rules-activity): the newest 50 before the point the feed jumped to, or with lastId and limit the next older ones.",
    }),
    ApiResponse({ status: 200, type: ActivityPageResponseDto }),
  );
}

export function ApiFindImportRulesActivityCalendar() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the import rules activity calendar',
      description:
        'Returns the first and last activity in the saved filters and the activities counted by the hour, by the day or by the day over one year, on the clock of the time zone asked for.',
    }),
    ApiResponse({ status: 200, type: ActivityCalendarResponseDto }),
  );
}

export function ApiDeleteImportCharge() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete an import charge',
      description: 'Deletes a charge with its tariffs; refused while another charge is based on it.',
    }),
    ApiParam({ name: 'id', description: 'Import rule ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
    ApiResponse({ status: 409, description: 'Another charge is based on it.' }),
  );
}

export function ApiDeleteImportTariff() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a tariff', description: 'Deletes a tariff.' }),
    ApiParam({ name: 'id', description: 'Import rule ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiDeleteImportValueRule() {
  return applyDecorators(
    ApiOperation({
      summary: "Delete a country's customs value rule",
      description: "Deletes a country's rule; the duty of imports into it is then not known.",
    }),
    ApiParam({ name: 'id', description: 'Import rule ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}
