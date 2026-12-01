import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import type { CreatePurchaseSupplierBillingDto } from '@commerce/purchases/dto/request/create-purchase-supplier-billing.dto';
import type { DirectReceiptOpenLinesQueryDto } from '@commerce/purchases/dto/request/direct-receipt-open-lines-query.dto';
import type { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import type { ReceiveWithInvoiceOpenLinesQueryDto } from '@commerce/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import type { CreatedPurchaseSupplierBillingResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-billing-response.dto';
import type { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import type { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import type { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PurchasesGatewayService {
  private readonly logger = new Logger(PurchasesGatewayService.name);

  constructor(private readonly nats: NatsClientService) {}

  // Drafts a supplier invoice for the received, uninvoiced goods of the supplier's POs invoiced on their own
  createSupplierBilling(
    dto: CreatePurchaseSupplierBillingDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log(
      `site.purchases.supplierBilling.create — supplierId: ${dto.supplierId}, invoice: ${dto.documentNumber}`,
    );
    return this.nats.send('commerce', 'site.purchases.supplierBilling.create', dto);
  }

  // Drafts a Receive with Invoice: the inbound deliveries, goods receipts and supplier invoice of the supplier's invoice
  createReceiveWithInvoice(
    dto: ReceiveWithInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log(
      `site.purchases.receiveWithInvoices.create — supplierId: ${dto.supplierId}, invoice: ${dto.documentNumber}, lines: ${dto.lines.length}`,
    );
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.create', dto);
  }

  // Drafts a direct receipt of what a supplier delivered against released allocations across the site's open purchases
  createDirectReceipt(dto: CreateDirectReceiptDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`site.purchases.directReceipts.create — supplierId: ${dto.supplierId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.purchases.directReceipts.create', dto);
  }

  // Replaces a draft Receive with Invoice
  updateReceiveWithInvoice(invoiceId: string, dto: ReceiveWithInvoiceDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.update — invoiceId: ${invoiceId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.update', { invoiceId, ...dto });
  }

  // Posts a draft Receive with Invoice's goods receipts and its supplier invoice
  postReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.post — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.post', { invoiceId });
  }

  // Returns a Receive with Invoice with its lines, purchases, receipts and holds
  findReceiveWithInvoiceById(invoiceId: string): Promise<ReceiveWithInvoiceDetailResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.findById — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.findById', { invoiceId });
  }

  // Returns the supplier's allocations and order lines still open to receive and invoice at once
  findReceiveWithInvoiceOpenLines(
    query: ReceiveWithInvoiceOpenLinesQueryDto,
  ): Promise<ReceiveWithInvoiceOpenLineResponseDto[]> {
    this.logger.log(`site.purchases.receiveWithInvoices.openLines — supplierId: ${query.supplierId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.openLines', query);
  }

  // Returns the supplier's released allocations a direct receipt may still receive at the site
  findDirectReceiptOpenLines(query: DirectReceiptOpenLinesQueryDto): Promise<DirectReceiptOpenLineResponseDto[]> {
    this.logger.log(`site.purchases.directReceipts.openLines — supplierId: ${query.supplierId}`);
    return this.nats.send('commerce', 'site.purchases.directReceipts.openLines', query);
  }

  // Discards a draft Receive with Invoice and the documents it drafted
  discardReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.discard — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.discard', { invoiceId });
  }
}
