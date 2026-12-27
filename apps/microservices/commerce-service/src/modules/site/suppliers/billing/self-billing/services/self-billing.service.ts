import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { InvoiceableGoodsReceiptRow } from '@domain/supplier-billing/repositories/invoiceable-goods-receipts.repository';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierBillingLinesDomainService } from '@domain/supplier-billing/services/supplier-billing-lines.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import _ from '@vritti/api-sdk/lodash';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO, parseISO } from 'date-fns';
import {
  PurchaseOrderStatusValues,
  reducedExchangeRatio,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
  selfInvoiced,
} from '@/db/schema';
import { SupplierBillingService, type SupplierBillingSite } from '../../root/services/supplier-billing.service';

// Self-billing (evaluated receipt settlement): for a supplier that agreed we bill ourselves on its behalf, a posted
// receipt is invoiced by us at the order prices, under our own number, without waiting for the supplier's invoice
@Injectable()
export class SelfBillingService {
  private readonly logger = new Logger(SelfBillingService.name);

  constructor(
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly invoiceLinesService: SupplierBillingLinesDomainService,
    private readonly holdsService: SupplierBillingHoldsDomainService,
    private readonly supplierBillingService: SupplierBillingService,
    private readonly database: PrimaryDatabaseService,
  ) {}

  // Drafts the self-invoices of a posted receipt's lots on self-invoiced order lines still open to invoice, one per
  // order currency and rate, in the caller's transaction; a line at an estimated price is left to the supplier's invoice.
  // Returns their ids, none when nothing on the receipt is self-invoiced
  async draftForReceipt(goodsReceiptId: string, site: SupplierBillingSite): Promise<string[]> {
    const rows = await this.invoicesService.findInvoiceableGoodsReceiptRows({
      goodsReceiptId,
      siteId: site.siteId ?? undefined,
    });
    const toBill = rows.filter(
      (row) =>
        selfInvoiced(row) &&
        row.poStatus !== PurchaseOrderStatusValues.CANCELLED &&
        SupplierBillingLinesDomainService.openQtyOf(row).gt(0),
    );
    const groups = _.groupBy(toBill, (row) => {
      const rate = reducedExchangeRatio(row.receiptExchangeRate);
      return `${row.poSupplierId}|${row.poCurrencyCode}|${rate.fromUnits}:${rate.toUnits}`;
    });
    const ids: string[] = [];
    for (const receipts of Object.values(groups)) {
      ids.push(await this.draft(receipts, site));
    }
    return ids;
  }

  // Cancels an invoice; a posted self-invoice is drafted again from the receipts it billed in the same transaction, so
  // they are never left without a bill
  async cancel(id: string, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesService.findEditableOrThrow(id);
    if (
      invoice.source !== SupplierBillingSourceValues.SELF_INVOICED ||
      invoice.status !== SupplierBillingStatusValues.POSTED
    ) {
      return this.supplierBillingService.cancel(id, leCurrencyCode);
    }
    const goodsReceiptIds = await this.invoicesService.findGoodsReceiptIds(id);
    return this.database.runInTransaction(async () => {
      const result = await this.supplierBillingService.cancel(id, leCurrencyCode);
      for (const goodsReceiptId of goodsReceiptIds) {
        await this.draftForReceipt(goodsReceiptId, { siteId: invoice.siteId, leCurrencyCode });
      }
      return { ...result, message: `${result.message} A new self-invoice is drafted from its receipts.` };
    });
  }

  // Creates one self-invoice dated on the receipt, in the order's currency, rate and payment term, with a line per open lot
  // at the PO price
  private async draft(receipts: InvoiceableGoodsReceiptRow[], site: SupplierBillingSite): Promise<string> {
    const [first] = receipts;
    const documentNumber = await this.invoicesService.generateSelfInvoiceNumber();
    const documentDate = formatISO(parseISO(first.receivedDate), { representation: 'date' });
    const { data } = await this.supplierBillingService.create(
      {
        supplierId: first.poSupplierId,
        purchasingOrganizationId: PurchaseOrdersDomainService.purchasingOrgIdOf(first.poPurchasingOrganizationId),
        documentNumber,
        documentDate,
        currencyCode: first.poCurrencyCode,
        exchangeRate: first.receiptExchangeRate,
      },
      site,
      SupplierBillingSourceValues.SELF_INVOICED,
    );
    await this.invoiceLinesService.draftFromReceipts(data, receipts);
    await this.supplierBillingService.followOrderPaymentTerm(data);
    await this.holdsService.sync(data.id, site.leCurrencyCode);
    this.logger.log(`Drafted self-invoice ${documentNumber} for receipt ${first.grNumber} — ${receipts.length} lots`);
    return data.id;
  }
}
