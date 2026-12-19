import { LeCustomerBillingTableQueryDto } from '@commerce/customer-billing/dto/request/le-customer-billing-table-query.dto';
import { RecordCustomerBillingSettlementDto } from '@commerce/customer-billing/dto/request/record-customer-billing-settlement.dto';
import { SetCustomerBillingEInvoiceDto } from '@commerce/customer-billing/dto/request/set-customer-billing-e-invoice.dto';
import { CreatedCustomerBillingSettlementResponseDto } from '@commerce/customer-billing/dto/response/created-customer-billing-settlement-response.dto';
import { LeCustomerBillingDetailResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-detail-response.dto';
import { CustomerBillingTableResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiResponse } from '@nestjs/swagger';

const invoiceId = ApiParam({ name: 'id', description: 'Customer invoice ID' });
const notFound = ApiResponse({ status: 404, description: 'Customer invoice not found.' });

export function ApiCreateSettlement() {
  return applyDecorators(
    ApiOperation({
      summary: 'Record a settlement',
      description:
        "Records what another of our legal entities paid against one of the legal entity's invoices, on both companies' books in one transaction: the payment received against the invoice here, and the payment made against the buyer's copy of it. Part of what is outstanding may be settled, never more; refused while the buyer's copy is held or payments to the supplier are blocked. Both payment statuses follow.",
    }),
    invoiceId,
    ApiBody({ type: RecordCustomerBillingSettlementDto }),
    ApiResponse({
      status: 201,
      description: 'Settlement recorded.',
      type: CreatedCustomerBillingSettlementResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        "Not an invoice owed by another of our companies, raised by another company, in another currency, more than is outstanding, dated before the invoice, or the buyer's copy is held or blocked.",
    }),
    notFound,
  );
}

export function ApiSetEInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Record the e-invoice reference',
      description:
        "Records the reference, acknowledgement number and acknowledgement time the tax authority's e-invoice system gave one of the legal entity's invoices or credit notes. The document leaves the E_INVOICE_PENDING view; entering it again corrects it.",
    }),
    invoiceId,
    ApiBody({ type: SetCustomerBillingEInvoiceDto }),
    ApiResponse({ status: 200, description: 'E-invoice reference recorded.' }),
    ApiResponse({
      status: 400,
      description: "Raised by another company, or under a registration that doesn't issue e-invoices.",
    }),
    notFound,
  );
}

export function ApiFindById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a customer invoice',
      description:
        'Returns a customer invoice or credit note the legal entity issued or received: its parties as on the document, place of supply, lines with their tax per component, its tax totalled per component and rate, the credit notes raised on it, what was settled and what is still outstanding.',
    }),
    invoiceId,
    ApiResponse({ status: 200, description: 'Customer invoice retrieved.', type: LeCustomerBillingDetailResponseDto }),
    notFound,
  );
}

export function ApiGetTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'List customer invoices',
      description:
        "Returns a page of the legal entity's invoices and credit notes (view=ISSUED), those other legal entities raised to it (view=RECEIVED), or its own still waiting for an e-invoice reference (view=E_INVOICE_PENDING), newest first by default, using the user's saved table state for that view.",
    }),
    ApiQuery({ type: LeCustomerBillingTableQueryDto }),
    ApiResponse({ status: 200, description: 'Customer invoices retrieved.', type: CustomerBillingTableResponseDto }),
  );
}

export function ApiDownloadPdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a customer invoice PDF',
      description:
        'Streams the invoice as an A4 tax invoice, or a credit note with the invoice it corrects: both parties as on the document, place of supply, and per line the commodity code, quantity, unit, rate, taxable value and tax per component.',
    }),
    invoiceId,
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    notFound,
  );
}
