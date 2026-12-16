import { SalesInvoicesTableQueryDto } from '@commerce/sales-invoices/dto/request/sales-invoices-table-query.dto';
import { SalesInvoiceDetailResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-detail-response.dto';
import { SalesInvoiceTableResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiResponse } from '@nestjs/swagger';

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a sales invoice',
      description:
        'Returns a sales invoice the site issued or received: its parties as on the invoice, place of supply, lines with their tax per component, and its tax totalled per component and rate. The source document is named by sourceType and sourceId.',
    }),
    ApiParam({ name: 'id', description: 'Sales invoice ID' }),
    ApiResponse({ status: 200, description: 'Sales invoice retrieved.', type: SalesInvoiceDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Sales invoice not found.' }),
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List sales invoices',
      description:
        "Returns a page of the sales invoices the site issued (view=ISSUED) or received (view=RECEIVED), newest first by default, using the user's saved table state for that view.",
    }),
    ApiQuery({ type: SalesInvoicesTableQueryDto }),
    ApiResponse({ status: 200, description: 'Sales invoices retrieved.', type: SalesInvoiceTableResponseDto }),
  );
}

export function ApiDownloadPdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a tax invoice PDF',
      description:
        "Streams the sales invoice as an A4 tax invoice: both parties' tax registration number, legal name and address, place of supply, and per line the commodity code, quantity, unit, rate, taxable value and tax per component.",
    }),
    ApiParam({ name: 'id', description: 'Sales invoice ID' }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    ApiResponse({ status: 404, description: 'Sales invoice not found.' }),
  );
}
