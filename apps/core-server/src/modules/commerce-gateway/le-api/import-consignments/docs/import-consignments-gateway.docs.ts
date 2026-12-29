import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import {
  CustomsDeclarationDto,
  RecordDutyPaymentDto,
  SetAssessedChargeDto,
  SetDeclaredValueDto,
} from '@commerce/import-consignments/dto/request/customs-declaration.dto';
import {
  AddImportDeliveriesDto,
  CreateImportConsignmentDto,
  SetImportConsignmentStatusDto,
  UpdateImportConsignmentDto,
  UpdateImportLineDto,
} from '@commerce/import-consignments/dto/request/import-consignment.dto';
import { AddImportCostDto, UpdateImportCostDto } from '@commerce/import-consignments/dto/request/import-cost.dto';
import { CustomsDeclarationResponseDto } from '@commerce/import-consignments/dto/response/customs-declaration-response.dto';
import {
  ImportConsignmentCountsResponseDto,
  ImportConsignmentLineResponseDto,
  ImportConsignmentResponseDto,
  ImportConsignmentTableResponseDto,
} from '@commerce/import-consignments/dto/response/import-consignment-response.dto';
import { ImportCostResponseDto } from '@commerce/import-consignments/dto/response/import-cost-response.dto';
import { ImportWorkingsResponseDto } from '@commerce/import-consignments/dto/response/import-workings-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create an import consignment',
      description:
        "Puts whole inbound deliveries of one site on a new consignment, each line with its item's commodity code and the country the supplier's item is from. The country is the site's.",
    }),
    ApiBody({ type: CreateImportConsignmentDto }),
    ApiResponse({ status: 201, description: 'Created; data holds its id and number.' }),
    ApiResponse({ status: 400, description: 'A delivery can not be added.' }),
  );
}

export function ApiAddDeliveriesImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add deliveries to an import consignment',
      description: 'Adds inbound deliveries of its site while customs has not cleared it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiBody({ type: AddImportDeliveriesDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A delivery can not be added, or customs cleared the consignment.' }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiCreateCostImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a cost to an import consignment',
      description: 'Adds a cost the goods share. Stock already received on the consignment takes its part.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiBody({ type: AddImportCostDto }),
    ApiResponse({ status: 201, description: 'Added.' }),
    ApiResponse({ status: 400, description: 'Its supplier may not bill it, or there is no exchange rate.' }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiCreateDeclaration() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a customs declaration',
      description:
        'Drafts a declaration with the customs value and charges the import rules work out on its date. Once one is posted, a new draft amends it and starts from what was entered by hand on it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiBody({ type: CustomsDeclarationDto }),
    ApiResponse({ status: 201, description: 'Drafted; data holds its id and number.' }),
    ApiResponse({ status: 400, description: 'The agent is not marked as a customs agent.' }),
    ApiResponse({ status: 409, description: 'A draft is open, or another consignment has the number.' }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiUpdateImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an import consignment',
      description: 'Changes its details and works its duty and the stock received on it out again.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiBody({ type: UpdateImportConsignmentDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiSetStatusImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Move an import consignment',
      description: 'Sets whether it is planned, in transit or at customs; its posted declaration clears it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiBody({ type: SetImportConsignmentStatusDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'Customs cleared it already.' }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiUpdateLineImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update the goods of an import consignment',
      description: 'Sets what the goods are declared as and where they are from, and works their duty out again.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'lineId', description: 'Line ID' }),
    ApiBody({ type: UpdateImportLineDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Line not found.' }),
  );
}

export function ApiUpdateCostImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a cost of an import consignment',
      description: 'Changes a cost no invoice settles; the stock received takes the difference.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'costId', description: 'Import cost ID' }),
    ApiBody({ type: UpdateImportCostDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Cost not found.' }),
    ApiResponse({ status: 409, description: 'An invoice names it.' }),
  );
}

export function ApiUpdateDeclaration() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a draft customs declaration',
      description: 'Changes a draft and works it out again, keeping what was entered by hand.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'declarationId', description: 'Customs declaration ID' }),
    ApiBody({ type: CustomsDeclarationDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'It is posted already.' }),
    ApiResponse({ status: 404, description: 'Declaration not found.' }),
  );
}

export function ApiSetDeclaredValueImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Set a declared customs value',
      description: 'Enters the customs value customs took, and works out again what is charged on it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'declarationId', description: 'Customs declaration ID' }),
    ApiParam({ name: 'lineId', description: 'Line ID' }),
    ApiBody({ type: SetDeclaredValueDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'It is posted already.' }),
    ApiResponse({ status: 404, description: 'Line not found.' }),
  );
}

export function ApiSetAssessedChargeImport() {
  return applyDecorators(
    ApiOperation({ summary: 'Set an assessed charge', description: 'Enters what customs charged.' }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'declarationId', description: 'Customs declaration ID' }),
    ApiParam({ name: 'chargeId', description: 'Declaration charge ID' }),
    ApiBody({ type: SetAssessedChargeDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'It is posted already.' }),
    ApiResponse({ status: 404, description: 'Charge not found.' }),
  );
}

export function ApiPostDeclaration() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a customs declaration',
      description:
        'Clears the consignment, supersedes the declaration it amends and moves the stock received on it to the assessed duty.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'declarationId', description: 'Customs declaration ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'A value or charge is still empty.' }),
    ApiResponse({ status: 404, description: 'Declaration not found.' }),
  );
}

export function ApiRecordDutyPayment() {
  return applyDecorators(
    ApiOperation({
      summary: 'Record the payment of duty',
      description: 'Records the day and reference customs was paid under, on a posted declaration we pay ourselves.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'declarationId', description: 'Customs declaration ID' }),
    ApiBody({ type: RecordDutyPaymentDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'It is a draft, or the agent paid it.' }),
    ApiResponse({ status: 404, description: 'Declaration not found.' }),
  );
}

export function ApiFindByIdImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get an import consignment',
      description: 'Returns a consignment with its site, suppliers, deliveries and declaration.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: ImportConsignmentResponseDto }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiFindForTableImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'List import consignments',
      description: "Returns one page of consignments, the latest first, by the user's saved table state.",
    }),
    ApiResponse({ status: 200, type: ImportConsignmentTableResponseDto }),
  );
}

export function ApiFindCountsImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Count the rows of an import consignment',
      description: 'Returns how many goods lines, costs and declarations it has.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: ImportConsignmentCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiFindLinesImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the goods of an import consignment',
      description: 'Returns its lines, delivery by delivery.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: [ImportConsignmentLineResponseDto] }),
  );
}

export function ApiFindWorkingsImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Work out an import consignment',
      description:
        'Returns its customs value, duty, recoverable tax and costs line by line, as customs assessed them or as the import rules work them out, with what is still missing.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: ImportWorkingsResponseDto }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiFindCostsImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the costs of an import consignment',
      description: 'Returns each cost with who bills it, the invoice settling it and what stock took of it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: [ImportCostResponseDto] }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiFindDeclarations() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the customs declarations of an import consignment',
      description: 'Returns its declarations, the latest first.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: [CustomsDeclarationResponseDto] }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiDeleteImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete an import consignment',
      description: 'Deletes it with its costs and the draft of its declaration; its deliveries stay.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({
      status: 409,
      description: 'Goods were received, customs assessed it or an invoice names its costs.',
    }),
    ApiResponse({ status: 404, description: 'Import consignment not found.' }),
  );
}

export function ApiRemoveDeliveryImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Take a delivery off an import consignment',
      description: 'Takes off a delivery nothing of which was received, while customs has not cleared the consignment.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'deliveryId', description: 'Inbound delivery ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'It is the last one, or customs cleared the consignment.' }),
    ApiResponse({ status: 409, description: 'Goods of it were received.' }),
  );
}

export function ApiDeleteCostImport() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a cost of an import consignment',
      description: 'Takes a cost no invoice settles off the consignment and off the stock received on it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'costId', description: 'Import cost ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Cost not found.' }),
    ApiResponse({ status: 409, description: 'An invoice names it.' }),
  );
}

export function ApiDeleteDeclaration() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a draft customs declaration',
      description: 'Deletes a draft; the consignment is worked out without it.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiParam({ name: 'declarationId', description: 'Customs declaration ID' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'It is posted already.' }),
    ApiResponse({ status: 404, description: 'Declaration not found.' }),
  );
}

export function ApiFindActivitiesImport() {
  return applyDecorators(
    ApiOperation({
      summary: "Get an import consignment's activity",
      description:
        "Returns the newest activities on one consignment, its costs and its customs declarations and who did each, as the user's saved context asks: the newest 50 before the point the feed jumped to, or with lastId and limit the next older ones.",
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: ActivityPageResponseDto }),
  );
}

export function ApiFindActivityCalendarImport() {
  return applyDecorators(
    ApiOperation({
      summary: "Get an import consignment's activity calendar",
      description:
        'Returns the first and last activity on one consignment and its activities counted by the hour, by the day or by the day over one year, on the clock of the time zone asked for.',
    }),
    ApiParam({ name: 'id', description: 'Import consignment ID' }),
    ApiResponse({ status: 200, type: ActivityCalendarResponseDto }),
  );
}
