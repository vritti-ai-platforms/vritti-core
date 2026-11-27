import { CreateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/create-supplier-billing.dto';
import { ReleaseSupplierBillingHoldDto } from '@commerce/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import { SendSupplierBillingEmailDto } from '@commerce/supplier-billing/dto/request/send-supplier-billing-email.dto';
import { SupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/supplier-billing-line.dto';
import { UpdateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/update-supplier-billing.dto';
import { InvoiceableGoodsReceiptResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-goods-receipt-response.dto';
import { SupplierBillingCountsResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-counts-response.dto';
import {
  SupplierBillingDetailResponseDto,
  SupplierBillingResponseDto,
} from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import { SupplierEnrollmentCountsResponseDto } from '@commerce/supplier-enrollments/dto/response/supplier-enrollment-counts-response.dto';
import { SupplierItemCountsResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-counts-response.dto';
import { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiProduces, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiFindForTableSiteSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's invoices at the site",
      description:
        "Returns a page of the supplier's invoices at the session site with the purchase orders their lines invoice and their open hold counts, using the user's saved table state.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoices retrieved.', type: SupplierBillingTableResponseDto }),
  );
}

export function ApiFindSiteSupplierBillingableGoodsReceipts() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's receipts still to invoice at the site",
      description:
        "Returns the posted receipt lots (or receipt items without lots) of the supplier's purchase orders at the session site with primary quantity left to invoice, oldest receipt first — the invoice line picker.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({
      status: 200,
      description: 'Invoiceable goods receipts retrieved.',
      type: [InvoiceableGoodsReceiptResponseDto],
    }),
  );
}

export function ApiFindSiteSupplierBillingCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count the lines and holds of one of a supplier's invoices",
      description: "One count per tab of the invoice's detail page, so each tab can show how many rows it lists.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: SupplierBillingCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier invoice not found.' }),
  );
}

export function ApiFindSiteSupplierBillingById() {
  return applyDecorators(
    ApiOperation({
      summary: "Get one of a supplier's invoices",
      description:
        'Returns the invoice with its item and charge lines, the receipt lot each item line invoices and every hold.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoice retrieved.', type: SupplierBillingDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier invoice not found.' }),
  );
}

export function ApiCreateSiteSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a supplier invoice at the site',
      description:
        "Records a draft invoice of the supplier at the session site. The currency defaults to the supplier's and must be one of its currencies; the rate is 1 in the legal entity's currency and required otherwise. Payment term and due date come from the supplier's enrollment at the site.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiBody({ type: CreateSupplierBillingDto }),
    ApiResponse({ status: 201, description: 'Supplier invoice created.', type: SupplierBillingResponseDto }),
    ApiResponse({
      status: 400,
      description: "The currency is not one of the supplier's, or the exchange rate is missing or does not fit it.",
    }),
    ApiResponse({ status: 404, description: 'The supplier is not enrolled at the site.' }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiUpdateSiteSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a supplier invoice',
      description:
        'Updates the header of a draft or posted invoice; a new invoice date moves the due date, a posted invoice is re-costed and the holds are recomputed.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiBody({ type: UpdateSupplierBillingDto }),
    ApiResponse({ status: 200, description: 'Supplier invoice updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The invoice is cancelled, the exchange rate does not fit its currency, or the tax date changes on a posted invoice.',
    }),
    ApiResponse({
      status: 409,
      description:
        'The supplier already has an invoice with this number; or the invoice is a Receive with Invoice draft, changed only through its Purchase (Belongs to a Purchase).',
    }),
  );
}

export function ApiPostSiteSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a supplier invoice',
      description:
        "Posts a draft: sets the final cost of the stock it invoices, spreads its charges as landed cost, recomputes the holds and moves the order lines' invoiced quantities and the orders' invoice status.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoice posted.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The invoice is not a draft, has no lines, has a rate other than 1 in the legal entity's currency, names a receipt that is not posted, or has charges without item lines.",
    }),
    ApiResponse({
      status: 409,
      description:
        'A lot is invoiced beyond its accepted quantity across live invoices; or the invoice is a Receive with Invoice draft, changed only through its Purchase (Belongs to a Purchase).',
    }),
  );
}

export function ApiReleaseSiteSupplierBillingHold() {
  return applyDecorators(
    ApiOperation({
      summary: 'Release a supplier invoice hold',
      description:
        'Releases an open hold with a reason; it stays released unless its detail changes when the holds are recomputed.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiParam({ name: 'holdId', description: 'Hold ID' }),
    ApiBody({ type: ReleaseSupplierBillingHoldDto }),
    ApiResponse({ status: 200, description: 'Hold released.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The hold is not open, or the invoice is cancelled.' }),
    ApiResponse({ status: 404, description: 'Hold not found.' }),
  );
}

export function ApiCreateSiteSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a line to a supplier invoice',
      description:
        "Adds an ITEM line invoicing a posted receipt lot of an order line, or a CHARGE line for a landed cost, and recomputes the holds. On a posted invoice the stock is re-costed and the order's invoiced quantities move in the same transaction.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiBody({ type: SupplierBillingLineDto }),
    ApiResponse({ status: 201, description: 'Line added.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The receipt is not on the order line, not posted, of another supplier, site or currency; the lot is missing or not on the receipt; more is invoiced than received; an amount is in another currency or the discount is too large; or the category is not a charge category.',
    }),
    ApiResponse({ status: 404, description: 'Receipt item or cost category not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The invoice is a Receive with Invoice draft, changed only through its Purchase (Belongs to a Purchase).',
    }),
  );
}

export function ApiUpdateSiteSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a supplier invoice line',
      description: 'Replaces the fields of a line with the same checks as adding one and recomputes the holds.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiParam({ name: 'lineId', description: 'Invoice line ID' }),
    ApiBody({ type: SupplierBillingLineDto }),
    ApiResponse({ status: 200, description: 'Line updated.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The line fails one of the checks of adding a line.' }),
    ApiResponse({ status: 404, description: 'Invoice line not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The invoice is a Receive with Invoice draft, changed only through its Purchase (Belongs to a Purchase).',
    }),
  );
}

export function ApiDeleteSiteSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a supplier invoice line',
      description: 'Removes a line and recomputes the holds.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID' }),
    ApiParam({ name: 'lineId', description: 'Invoice line ID' }),
    ApiResponse({ status: 200, description: 'Line removed.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Invoice line not found.' }),
    ApiResponse({
      status: 409,
      description:
        'The invoice is a Receive with Invoice draft, changed only through its Purchase (Belongs to a Purchase).',
    }),
  );
}

export function ApiFindSiteSupplierCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a supplier's items, quotations and invoices at the site",
      description:
        "One count per list tab of the supplier's page at the session site, enrolled or not: the items the site lists, the quotations it reads and its invoices.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiResponse({ status: 200, type: SupplierEnrollmentCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier not found.' }),
  );
}

export function ApiFindSiteSupplierSiteItemCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a supplier item's prices the site reads",
      description:
        "One count per list tab of the supplier item's page at the session site: the price rows it reads, its own and the legal entity's.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'itemId', description: 'Supplier item ID' }),
    ApiResponse({ status: 200, type: SupplierItemCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier item not found.' }),
  );
}

export function ApiFindSiteSupplierQuotationCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a quotation's lines and the sites it is posted to",
      description: "One count per list tab of the quotation's page at the session site.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'quotationId', description: 'Supplier quotation ID' }),
    ApiResponse({ status: 200, type: SupplierQuotationCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Quotation not found.' }),
  );
}

export function ApiSendSiteSupplierBillingEmail() {
  return applyDecorators(
    ApiOperation({
      summary: 'Email a self-invoice to the supplier',
      description: "Emails a posted self-invoice with its PDF to the given address or the supplier's.",
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Self-invoice ID' }),
    ApiBody({ type: SendSupplierBillingEmailDto }),
    ApiResponse({ status: 200, description: 'Self-invoice emailed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Not a posted self-invoice, or no address to send it to and the supplier has none.',
    }),
  );
}

export function ApiDownloadSiteSupplierBillingPdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a self-invoice PDF',
      description: 'Streams a posted self-invoice as an A4 PDF.',
    }),
    ApiParam({ name: 'id', description: 'Supplier ID' }),
    ApiParam({ name: 'invoiceId', description: 'Self-invoice ID' }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    ApiResponse({ status: 400, description: 'Not a posted self-invoice.' }),
  );
}
