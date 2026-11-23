import type { CreatePurchaseSupplierInvoiceDto } from '@domain/purchases/dto/request/create-purchase-supplier-invoice.dto';
import type { SupplierInvoiceDto } from '@domain/supplier-invoices/dto/entity/supplier-invoice.dto';
import type { InvoiceableGoodsReceiptRow } from '@domain/supplier-invoices/repositories/invoiceable-goods-receipts.repository';
import { SupplierInvoiceHoldsDomainService } from '@domain/supplier-invoices/services/supplier-invoice-holds.service';
import {
  type PreparedSupplierInvoiceLine,
  SupplierInvoiceLinesDomainService,
} from '@domain/supplier-invoices/services/supplier-invoice-lines.service';
import { SupplierInvoicesDomainService } from '@domain/supplier-invoices/services/supplier-invoices.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrderStatusValues, SUPPLIER_INVOICE_PURCHASE_TYPES, SupplierInvoiceLineTypeValues } from '@/db/schema';
import { SupplierInvoicesService } from '@/modules/site/suppliers/invoices/root/services/supplier-invoices.service';

export interface PurchaseSupplierInvoiceSite {
  siteId?: string;
  leCurrencyCode: string;
}

@Injectable()
export class PurchasesSupplierInvoicesService {
  private readonly logger = new Logger(PurchasesSupplierInvoicesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly invoicesService: SupplierInvoicesDomainService,
    private readonly invoiceLinesService: SupplierInvoiceLinesDomainService,
    private readonly holdsService: SupplierInvoiceHoldsDomainService,
    private readonly supplierInvoicesService: SupplierInvoicesService,
  ) {}

  // Drafts the supplier's invoice of everything received and not yet invoiced on its POs at the site that are invoiced
  // on their own (only those scheduled for the named purchases when given), in the invoice's currency: one line per
  // posted receipt lot (or item without lots) at its PO line's price for all of its open accepted quantity
  async create(
    dto: CreatePurchaseSupplierInvoiceDto,
    site: PurchaseSupplierInvoiceSite,
  ): Promise<CreateResponseDto<{ supplierInvoiceId: string }>> {
    const receipts = await this.findInvoiceable(dto, site.siteId);
    const { purchaseIds, ...invoice } = dto;

    const created = await this.database.runInTransaction(async () => {
      const { data } = await this.supplierInvoicesService.create(invoice, {
        siteId: site.siteId,
        leCurrencyCode: site.leCurrencyCode,
      });
      await this.addLines(data, receipts);
      await this.holdsService.sync(data.id, site.leCurrencyCode);
      return data;
    });
    const orderCount = _.uniqBy(receipts, 'purchaseOrderId').length;
    this.logger.log(
      `purchases.supplierInvoices.create — ${created.invoiceNumber}, lines: ${receipts.length}, purchases: ${purchaseIds?.length ?? 'all'}`,
    );
    return {
      success: true,
      message: `Supplier invoice "${created.invoiceNumber}" drafted with ${pluralize('line', receipts.length, true)} across ${pluralize('purchase order', orderCount, true)}.`,
      data: { supplierInvoiceId: created.id },
    };
  }

  // Finds the posted receipts of the supplier's live POs at the site of a type invoiced on its own, in the invoice's
  // currency, still to invoice, narrowed to POs scheduled for the named purchases when given, rejecting an invoice with
  // nothing to invoice
  private async findInvoiceable(
    dto: CreatePurchaseSupplierInvoiceDto,
    siteId?: string,
  ): Promise<InvoiceableGoodsReceiptRow[]> {
    const invoiceable = await this.invoicesService.findInvoiceableGoodsReceiptRows({
      supplierId: dto.supplierId,
      siteId,
    });
    const receipts = invoiceable.filter(
      (row) =>
        SUPPLIER_INVOICE_PURCHASE_TYPES.includes(row.poPurchaseType) &&
        row.poStatus !== PurchaseOrderStatusValues.CANCELLED &&
        row.poCurrencyCode === dto.currencyCode &&
        (dto.purchaseIds === undefined || row.purchaseIds.some((id) => dto.purchaseIds?.includes(id))) &&
        this.invoicedQtyOf(row).gt(0),
    );
    if (receipts.length > 0) return receipts;
    throw new BadRequestException({
      label: 'Nothing to Invoice',
      detail: `Nothing received from this supplier at this site is left to invoice in ${dto.currencyCode}.`,
    });
  }

  // Adds one item line per receipt lot (or item without lots) for what is still open of it, in the caller's transaction
  private async addLines(invoice: SupplierInvoiceDto, receipts: InvoiceableGoodsReceiptRow[]): Promise<void> {
    const lines: PreparedSupplierInvoiceLine[] = [];
    for (const receipt of receipts) {
      const line = await this.invoiceLinesService.prepare(invoice, {
        lineType: SupplierInvoiceLineTypeValues.ITEM,
        purchaseOrderItemId: receipt.purchaseOrderItemId,
        goodsReceiptItemId: receipt.goodsReceiptItemId,
        goodsReceiptLotId: receipt.goodsReceiptLotId,
        invoicedQty: this.invoicedQtyOf(receipt).toNumber(),
        freeQty: 0,
        unitPrice: CurrencyAmountDto.from(receipt.poUnitPrice, receipt.poCurrencyCode),
      });
      lines.push(line);
    }
    await this.invoiceLinesService.createMany(invoice, lines);
  }

  // Converts what is still open to invoice of a receipt lot to its PO line's unit, rounded down so it never invoices more
  private invoicedQtyOf(receipt: InvoiceableGoodsReceiptRow): Decimal {
    return new Decimal(receipt.acceptedPrimaryQty)
      .minus(receipt.invoicedPrimaryQty)
      .times(receipt.poUomQty)
      .dividedBy(receipt.poPrimaryUomQty)
      .toDecimalPlaces(3, Decimal.ROUND_DOWN);
  }
}
