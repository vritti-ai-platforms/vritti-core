import { CustomerBillingTableQueryDto } from '@commerce/customer-billing/dto/request/customer-billing-table-query.dto';
import { CustomerBillingDetailResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-detail-response.dto';
import { CustomerBillingTableResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiResponse } from '@nestjs/swagger';

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a customer invoice',
      description:
        'Returns a customer invoice the site issued or received: its parties as on the invoice, place of supply, lines with their tax per component, and its tax totalled per component and rate. The source document is named by sourceType and sourceId.',
    }),
    ApiParam({ name: 'id', description: 'Customer invoice ID' }),
    ApiResponse({ status: 200, description: 'Customer invoice retrieved.', type: CustomerBillingDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Customer invoice not found.' }),
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List customer invoices',
      description:
        "Returns a page of the customer invoices the site issued (view=ISSUED) or received (view=RECEIVED), newest first by default, using the user's saved table state for that view.",
    }),
    ApiQuery({ type: CustomerBillingTableQueryDto }),
    ApiResponse({ status: 200, description: 'Customer invoices retrieved.', type: CustomerBillingTableResponseDto }),
  );
}

export function ApiDownloadPdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a tax invoice PDF',
      description:
        "Streams the customer invoice as an A4 tax invoice: both parties' tax registration number, legal name and address, place of supply, and per line the commodity code, quantity, unit, rate, taxable value and tax per component.",
    }),
    ApiParam({ name: 'id', description: 'Customer invoice ID' }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    ApiResponse({ status: 404, description: 'Customer invoice not found.' }),
  );
}
