import { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import { CreatePurchaseSupplierBillingDto } from '@commerce/purchases/dto/request/create-purchase-supplier-billing.dto';
import { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import { CreatedPurchaseSupplierBillingResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-billing-response.dto';
import { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateDirectReceipt() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a direct receipt',
      description:
        'Records what a supplier delivered at the site against released allocations of direct receipt purchases, across purchases: one confirmed purchase order per currency at the received quantities, an inbound delivery behind the receipt and a draft goods receipt, completed and posted in Goods Receipts. Discarding the receipt deletes that order.',
    }),
    ApiBody({ type: CreateDirectReceiptDto }),
    ApiResponse({ status: 201, description: 'Direct receipt drafted.', type: CreatedGoodsReceiptResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A line is not an open allocation of the supplier, exceeds its open quantity or has no price, or an exchange rate is missing.',
    }),
    ApiResponse({ status: 409, description: 'A purchase is no longer receiving.' }),
  );
}

export function ApiFindDirectReceiptOpenLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List direct receipt open lines',
      description:
        "Returns the supplier's released allocations at the site a direct receipt may still receive, with what is open of each in its own and the primary unit — the direct receipt line picker.",
    }),
    ApiResponse({ status: 200, description: 'Open lines retrieved.', type: [DirectReceiptOpenLineResponseDto] }),
  );
}

export function ApiCreateSupplierBilling() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a supplier invoice',
      description:
        "Drafts a supplier invoice at the site with one line per posted receipt lot of the supplier's purchase orders invoiced on their own still to invoice, at the order line price; only the given purchases when named. It is edited and posted in Supplier Invoices.",
    }),
    ApiBody({ type: CreatePurchaseSupplierBillingDto }),
    ApiResponse({
      status: 201,
      description: 'Supplier invoice drafted.',
      type: CreatedPurchaseSupplierBillingResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Nothing is left to invoice, or the exchange rate is missing.' }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiFindReceiveWithInvoiceOpenLines() {
  return applyDecorators(
    ApiOperation({
      summary: 'List Receive with Invoice open lines',
      description:
        'Returns what an invoice of the supplier may still receive — its released direct purchase allocations not yet on a purchase order and the lines of its confirmed orders invoiced with the goods — each in its own unit: the Receive with Invoice line picker.',
    }),
    ApiResponse({ status: 200, description: 'Open lines retrieved.', type: [ReceiveWithInvoiceOpenLineResponseDto] }),
  );
}

export function ApiCreateReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Draft a Receive with Invoice',
      description:
        "Enters the supplier's invoice once at the site: the direct purchase allocations it receives go on one confirmed purchase order, ordered lines are received on their own, with an inbound delivery and a draft goods receipt of the invoiced lines and one draft invoice naming their lots.",
    }),
    ApiBody({ type: ReceiveWithInvoiceDto }),
    ApiResponse({
      status: 201,
      description: 'Receive with Invoice drafted.',
      type: CreatedPurchaseSupplierBillingResponseDto,
    }),
    ApiResponse({
      status: 400,
      description:
        'A line names neither or both of allocationId and purchaseOrderItemId, is not open to the supplier, exceeds its open quantity or misses its batch, or the exchange rate is missing.',
    }),
    ApiResponse({ status: 409, description: 'The supplier already has an invoice with this number.' }),
  );
}

export function ApiFindReceiveWithInvoiceById() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a Receive with Invoice',
      description:
        'Returns the Receive with Invoice with its lines, the purchases and goods receipts it covers and, once posted, its holds.',
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiResponse({
      status: 200,
      description: 'Receive with Invoice retrieved.',
      type: ReceiveWithInvoiceDetailResponseDto,
    }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
  );
}

export function ApiUpdateReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a Receive with Invoice',
      description: 'Replaces a draft Receive with Invoice and every document it drafted.',
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiBody({ type: ReceiveWithInvoiceDto }),
    ApiResponse({ status: 200, description: 'Receive with Invoice updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A line names neither or both of allocationId and purchaseOrderItemId, is not open to the supplier, exceeds its open quantity or misses its batch, or the exchange rate is missing.',
    }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
    ApiResponse({
      status: 409,
      description: 'The Receive with Invoice is posted, or the invoice number is already used.',
    }),
  );
}

export function ApiPostReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Post a Receive with Invoice',
      description:
        "Posts the Receive with Invoice's draft goods receipts, landing the stock, then posts its invoice and computes its holds, in one transaction; holds never block posting.",
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiResponse({ status: 200, description: 'Receive with Invoice posted.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
    ApiResponse({ status: 409, description: 'The Receive with Invoice is already posted.' }),
  );
}

export function ApiDiscardReceiveWithInvoice() {
  return applyDecorators(
    ApiOperation({
      summary: 'Discard a Receive with Invoice',
      description:
        'Deletes the draft Receive with Invoice, its draft goods receipts and inbound deliveries, and a purchase order it created that nothing else uses.',
    }),
    ApiParam({ name: 'invoiceId', description: 'Supplier invoice ID of the Receive with Invoice' }),
    ApiResponse({ status: 200, description: 'Receive with Invoice discarded.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Receive with Invoice not found.' }),
    ApiResponse({ status: 409, description: 'The Receive with Invoice is posted.' }),
  );
}
