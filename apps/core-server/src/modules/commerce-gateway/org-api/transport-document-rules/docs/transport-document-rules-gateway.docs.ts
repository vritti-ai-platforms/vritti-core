import { CreateTransportDocumentRuleDto } from '@commerce/transport-document-rules/dto/request/create-transport-document-rule.dto';
import { UpdateTransportDocumentRuleDto } from '@commerce/transport-document-rules/dto/request/update-transport-document-rule.dto';
import { CreatedTransportDocumentRuleResponseDto } from '@commerce/transport-document-rules/dto/response/transport-document-rule-response.dto';
import { TransportDocumentRuleTableResponseDto } from '@commerce/transport-document-rules/dto/response/transport-document-rule-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const ruleId = ApiParam({ name: 'id', description: 'Transport document rule ID' });

export function ApiCreate() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a transport document rule',
      description:
        'Sets the document a stock transfer sent from a country, or from one of its regions, must travel with once its value reaches the threshold. A region’s rule takes the place of its country’s; with no rule, no document is needed.',
    }),
    ApiBody({ type: CreateTransportDocumentRuleDto }),
    ApiResponse({ status: 201, description: 'Rule added.', type: CreatedTransportDocumentRuleResponseDto }),
    ApiResponse({ status: 400, description: 'The region is not in the country, or the amount is invalid.' }),
    ApiResponse({ status: 409, description: 'The country or region already has a rule.' }),
  );
}

export function ApiUpdate() {
  return applyDecorators(
    ApiOperation({ summary: "Change a rule's document name and threshold" }),
    ruleId,
    ApiBody({ type: UpdateTransportDocumentRuleDto }),
    ApiResponse({ status: 200, description: 'Rule changed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Rule not found.' }),
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List transport document rules',
      description: "Returns a page of the rules, using the user's saved table state.",
    }),
    ApiResponse({ status: 200, description: 'Rules retrieved.', type: TransportDocumentRuleTableResponseDto }),
  );
}

export function ApiDelete() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a transport document rule',
      description: 'Removes the rule; a region falls back to its country’s rule, a country to none.',
    }),
    ruleId,
    ApiResponse({ status: 200, description: 'Rule removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Rule not found.' }),
  );
}
