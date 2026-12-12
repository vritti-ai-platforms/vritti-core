import type { CreatePurchaseSupplierBillingDto } from '@domain/purchases/dto/request/create-purchase-supplier-billing.dto';
import type { InvoiceableGoodsReceiptRow } from '@domain/supplier-billing/repositories/invoiceable-goods-receipts.repository';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierBillingLinesDomainService } from '@domain/supplier-billing/services/supplier-billing-lines.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrderStatusValues, SUPPLIER_INVOICE_PURCHASE_TYPES } from '@/db/schema';
import { SupplierBillingService } from '@/modules/site/suppliers/billing/root/services/supplier-billing.service';

export interface PurchaseSupplierBillingSite {
  siteId?: string;
  leCurrencyCode: string;
}

@Injectable()
export class PurchasesSupplierBillingService {
  private readonly logger = new Logger(PurchasesSupplierBillingService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly invoiceLinesService: SupplierBillingLinesDomainService,
    private readonly holdsService: SupplierBillingHoldsDomainService,
    private readonly supplierBillingService: SupplierBillingService,
  ) {}

  // Drafts the supplier's invoice of everything received and not yet invoiced on its POs at the site that are invoiced
  // on their own (only those scheduled for the named purchases when given), in the invoice's currency: one line per
  // posted receipt lot (or item without lots) at its PO line's price for all of its open accepted quantity
  async create(
    dto: CreatePurchaseSupplierBillingDto,
    site: PurchaseSupplierBillingSite,
  ): Promise<CreateResponseDto<{ supplierBillingId: string }>> {
    const receipts = await this.findInvoiceable(dto, site.siteId);
    const { purchaseIds, ...invoice } = dto;

    const created = await this.database.runInTransaction(async () => {
      const { data } = await this.supplierBillingService.create(invoice, {
        siteId: site.siteId,
        leCurrencyCode: site.leCurrencyCode,
      });
      await this.invoiceLinesService.draftFromReceipts(data, receipts);
      await this.holdsService.sync(data.id, site.leCurrencyCode);
      return data;
    });
    const orderCount = _.uniqBy(receipts, 'purchaseOrderId').length;
    this.logger.log(
      `purchases.supplierBilling.create — ${created.documentNumber}, lines: ${receipts.length}, purchases: ${purchaseIds?.length ?? 'all'}`,
    );
    return {
      success: true,
      message: `Supplier invoice "${created.documentNumber}" drafted with ${pluralize('line', receipts.length, true)} across ${pluralize('purchase order', orderCount, true)}.`,
      data: { supplierBillingId: created.id },
    };
  }

  // Finds the posted receipts of the supplier's live POs at the site of a type invoiced on its own, in the invoice's
  // currency, still to invoice, narrowed to POs scheduled for the named purchases when given, rejecting an invoice with
  // nothing to invoice
  private async findInvoiceable(
    dto: CreatePurchaseSupplierBillingDto,
    siteId?: string,
  ): Promise<InvoiceableGoodsReceiptRow[]> {
    const invoiceable = await this.invoicesService.findInvoiceableGoodsReceiptRows({
      supplierId: dto.supplierId,
      siteId,
    });
    const receipts = invoiceable.filter(
      (row) =>
        row.poPurchasingOrganizationId === dto.purchasingOrganizationId &&
        SUPPLIER_INVOICE_PURCHASE_TYPES.includes(row.poPurchaseType) &&
        row.poStatus !== PurchaseOrderStatusValues.CANCELLED &&
        row.poCurrencyCode === dto.currencyCode &&
        (dto.purchaseIds === undefined || row.purchaseIds.some((id) => dto.purchaseIds?.includes(id))) &&
        SupplierBillingLinesDomainService.openQtyOf(row).gt(0),
    );
    if (receipts.length > 0) return receipts;
    throw new BadRequestException({
      label: 'Nothing to Invoice',
      detail: `Nothing received from this supplier at this site is left to invoice in ${dto.currencyCode}.`,
    });
  }
}
