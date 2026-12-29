import { LeCreateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/le-create-supplier-billing.dto';
import { RefuseSupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/refuse-supplier-billing-line.dto';
import { ReleaseSupplierBillingHoldDto } from '@commerce/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import { SendSupplierBillingEmailDto } from '@commerce/supplier-billing/dto/request/send-supplier-billing-email.dto';
import { SupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/supplier-billing-line.dto';
import { UpdateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/update-supplier-billing.dto';
import { InvoiceableDeliveryCostResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-delivery-cost-response.dto';
import { InvoiceableGoodsReceiptResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-goods-receipt-response.dto';
import { InvoiceableImportsResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-imports-response.dto';
import { InvoiceableOrderLineResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-order-line-response.dto';
import { SupplierBillingCountsResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-counts-response.dto';
import {
  SupplierBillingDetailResponseDto,
  SupplierBillingResponseDto,
} from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiProduces, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiFindForTableSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'List supplier invoices for the data table',
      description:
        "Returns a page of the legal entity's supplier invoices with the purchase orders their lines invoice and their open hold counts, using the user's saved table state; the sites picked in the table's context bar (`filters.context`) narrow it.",
    }),
    ApiResponse({ status: 200, description: 'Supplier invoices retrieved.', type: SupplierBillingTableResponseDto }),
  );
}

export function ApiFindSupplierBillingInvoiceableGoodsReceipts() {
  return applyDecorators(
    ApiOperation({
      summary: "List a supplier's receipts still to invoice at a site",
      description:
        "Returns the posted receipt lots (or receipt items without lots) of the supplier's purchase orders at one of the legal entity's sites with primary quantity left to invoice, oldest receipt first — the invoice line picker.",
    }),
    ApiParam({ name: 'siteId', description: "One of the legal entity's sites" }),
    ApiResponse({
      status: 200,
      description: 'Invoiceable goods receipts retrieved.',
      type: [InvoiceableGoodsReceiptResponseDto],
    }),
    ApiResponse({ status: 400, description: "The site is not one of the legal entity's." }),
    ApiResponse({ status: 404, description: 'Site not found.' }),
  );
}

export function ApiFindSupplierBillingInvoiceableOrderLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List order lines that can be invoiced before the goods come',
      description:
        "Returns the supplier's lines on sent orders at one of the legal entity's sites whose invoice is matched to the order, with what no live invoice bills of them yet — the invoice line picker for goods not received.",
    }),
    ApiParam({ name: 'siteId', description: "One of the legal entity's sites" }),
    ApiResponse({ status: 200, description: 'Order lines retrieved.', type: [InvoiceableOrderLineResponseDto] }),
    ApiResponse({ status: 400, description: "The site is not one of the legal entity's." }),
  );
}

export function ApiFindSupplierBillingInvoiceableDeliveryCosts() {
  return applyDecorators(
    ApiOperation({
      summary: 'List the delivery costs an invoice can settle',
      description:
        "Returns what goods receipts took of freight, insurance and customs (SAP's planned delivery costs) that is owed to the invoice's supplier at its site, and not settled in full by posted invoices, oldest first — the picker of a delivery cost line.",
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, type: [InvoiceableDeliveryCostResponseDto] }),
    ApiResponse({ status: 404, description: 'Invoice not found.' }),
  );
}

export function ApiFindSupplierBillingInvoiceableImports() {
  return applyDecorators(
    ApiOperation({
      summary: 'List what of imports an invoice can charge',
      description:
        "Returns the costs of import consignments the invoice's supplier bills that no invoice settles yet, and the duty it paid customs for us in the invoice's currency with what is left to ask back — the pickers of an import cost line and a duty reimbursement line.",
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, type: InvoiceableImportsResponseDto }),
    ApiResponse({ status: 404, description: 'Invoice not found.' }),
  );
}

export function ApiFindSupplierBillingById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a supplier invoice',
      description:
        'Returns the invoice with its item and charge lines, the receipt lot each item line invoices and every hold.',
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoice retrieved.', type: SupplierBillingDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier invoice not found.' }),
  );
}

export function ApiFindSupplierBillingCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count a supplier invoice's lines and holds",
      description: "One count per tab of the invoice's detail page, so each tab can show how many rows it lists.",
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Counts retrieved.', type: SupplierBillingCountsResponseDto }),
    ApiResponse({ status: 404, description: 'Supplier invoice not found.' }),
  );
}

export function ApiCreateSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a supplier invoice',
      description:
        "Records a draft invoice of a supplier at one of the legal entity's sites. The currency defaults to the supplier's and must be one of its currencies; the rate is 1 in the legal entity's currency and required otherwise. Payment term and due date come from the supplier's enrollment at the site.",
    }),
    ApiBody({ type: LeCreateSupplierBillingDto }),
    ApiResponse({ status: 201, description: 'Supplier invoice created.', type: SupplierBillingResponseDto }),
    ApiResponse({
      status: 400,
      description:
        "The site is not one of the legal entity's, the currency is not one of the supplier's, or the exchange rate is missing or does not fit it.",
    }),
    ApiResponse({ status: 404, description: 'The site was not found or the supplier is not enrolled at it.' }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiUpdateSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a supplier invoice',
      description:
        'Updates the header of a draft or posted invoice; a new invoice date moves the due date, a posted invoice is re-costed and the holds are recomputed.',
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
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

export function ApiPostSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a supplier invoice',
      description:
        "Posts a draft: sets the final cost of the stock it invoices, spreads its charges as landed cost, recomputes the holds and moves the order lines' invoiced quantities and the orders' invoice status.",
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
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

export function ApiCancelSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel a supplier invoice',
      description:
        "Cancels a draft or posted invoice; a posted invoice's costing, landed charges and the order lines' invoiced quantities are reversed.",
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoice cancelled.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The invoice is already cancelled.' }),
  );
}

export function ApiDeleteSupplierBilling() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a supplier invoice', description: 'Deletes a draft invoice with its lines.' }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiResponse({ status: 200, description: 'Supplier invoice deleted.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The invoice is not a draft.' }),
    ApiResponse({
      status: 409,
      description:
        'The invoice is a Receive with Invoice draft, changed only through its Purchase (Belongs to a Purchase).',
    }),
  );
}

export function ApiRefuseSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Refuse what a line bills of goods not received',
      description:
        'The invoice keeps the line and its total as printed; once posted, a credit note takes the refused lines off what is owed. Sending false keeps the line waiting for the goods again.',
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiParam({ name: 'lineId', description: 'Invoice line ID' }),
    ApiBody({ type: RefuseSupplierBillingLineDto }),
    ApiResponse({ status: 200, description: 'Line refused, or kept waiting.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The goods of the line were received, or the invoice is cancelled.' }),
    ApiResponse({ status: 404, description: 'Invoice or line not found.' }),
  );
}

export function ApiReleaseSupplierBillingHold() {
  return applyDecorators(
    ApiOperation({
      summary: 'Release a supplier invoice hold',
      description:
        'Releases an open hold with a reason; it stays released unless its detail changes when the holds are recomputed.',
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
    ApiParam({ name: 'holdId', description: 'Hold ID' }),
    ApiBody({ type: ReleaseSupplierBillingHoldDto }),
    ApiResponse({ status: 200, description: 'Hold released.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The hold is not open, or the invoice is cancelled.' }),
    ApiResponse({ status: 404, description: 'Hold not found.' }),
  );
}

export function ApiCreateSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a line to a supplier invoice',
      description:
        "Adds an ITEM line invoicing a posted receipt lot of an order line, or a CHARGE line for a landed cost, and recomputes the holds. On a posted invoice the stock is re-costed and the order's invoiced quantities move in the same transaction.",
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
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

export function ApiUpdateSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a supplier invoice line',
      description: 'Replaces the fields of a line with the same checks as adding one and recomputes the holds.',
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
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

export function ApiDeleteSupplierBillingLine() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove a supplier invoice line',
      description: 'Removes a line and recomputes the holds.',
    }),
    ApiParam({ name: 'id', description: 'Supplier invoice ID' }),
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

export function ApiSendSupplierBillingEmail() {
  return applyDecorators(
    ApiOperation({
      summary: 'Email a self-invoice to the supplier',
      description: "Emails a posted self-invoice with its PDF to the given address or the supplier's.",
    }),
    ApiParam({ name: 'id', description: 'Self-invoice ID' }),
    ApiBody({ type: SendSupplierBillingEmailDto }),
    ApiResponse({ status: 200, description: 'Self-invoice emailed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Not a posted self-invoice, or no address to send it to and the supplier has none.',
    }),
  );
}

export function ApiDownloadSupplierBillingPdf() {
  return applyDecorators(
    ApiOperation({
      summary: 'Download a self-invoice PDF',
      description: 'Streams a posted self-invoice as an A4 PDF.',
    }),
    ApiParam({ name: 'id', description: 'Self-invoice ID' }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'PDF streamed.' }),
    ApiResponse({ status: 400, description: 'Not a posted self-invoice.' }),
  );
}
