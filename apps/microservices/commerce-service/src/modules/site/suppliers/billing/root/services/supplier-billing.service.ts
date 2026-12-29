import { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { SupplierBillingDto } from '@domain/supplier-billing/dto/entity/supplier-billing.dto';
import type { CreateSupplierBillingDto } from '@domain/supplier-billing/dto/request/create-supplier-billing.dto';
import type { ReleaseSupplierBillingHoldDto } from '@domain/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import type { UpdateSupplierBillingDto } from '@domain/supplier-billing/dto/request/update-supplier-billing.dto';
import type { InvoiceableGoodsReceiptFilter } from '@domain/supplier-billing/repositories/invoiceable-goods-receipts.repository';
import type { SupplierBillingRow } from '@domain/supplier-billing/repositories/supplier-billing.repository';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierBillingLinesDomainService } from '@domain/supplier-billing/services/supplier-billing-lines.service';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, UnauthorizedException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SupplierBillingSource, SupplierBillingSourceValues, SupplierBillingStatusValues } from '@/db/schema';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import type { InvoiceableGoodsReceiptWithDisplayDto } from '../dto/entity/invoiceable-goods-receipt-with-display.dto';
import { SupplierBillingRecostingService } from './supplier-billing-recosting.service';

export interface SupplierBillingSite {
  siteId?: string | null;
  leCurrencyCode: string;
}

@Injectable()
export class SupplierBillingService {
  private readonly logger = new Logger(SupplierBillingService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly holdsService: SupplierBillingHoldsDomainService,
    private readonly recostingService: SupplierBillingRecostingService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly supplierLeEnrollmentsService: SupplierLeEnrollmentsDomainService,
    private readonly paymentTermsService: PaymentTermsDomainService,
    private readonly paymentTermRulesService: PaymentTermRulesDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchaseProgressService: PurchaseProgressService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly linesService: SupplierBillingLinesDomainService,
  ) {}

  // Records a draft invoice of a supplier at the legal entity — for one of its sites when named — in the currencies of the
  // supplier's terms in force there, on the LE record's term for invoices without a PO (the POs' term replaces it as soon
  // as a line invoices one) and from the supplier's tax registration that bills the site
  async create(
    dto: CreateSupplierBillingDto,
    site: SupplierBillingSite,
    source: SupplierBillingSource = SupplierBillingSourceValues.ENTERED,
  ): Promise<CreateResponseDto<SupplierBillingDto>> {
    const terms = await this.supplierTermsService.findBySupplierAndSiteOrThrow(
      dto.supplierId,
      site.siteId ?? undefined,
      {
        purchasingOrganizationId: dto.purchasingOrganizationId,
      },
    );
    // The term alone does not say so: one of our own sites selling to another of our companies has one
    if (terms.purchaseWay.fromOwnSite || terms.paymentTermId === null) {
      throw new BadRequestException({
        label: 'Billed by Our Company',
        detail:
          'This supplier is one of our sites; its invoices come from its own billing when it ships, never entered here.',
        errors: [{ field: 'supplierId', message: 'One of our sites' }],
      });
    }
    const legalEntityRecord = terms.legalEntityId
      ? await this.supplierLeEnrollmentsService.findForSupplierAndLegalEntity(dto.supplierId, terms.legalEntityId)
      : undefined;
    const paymentTerm = await this.paymentTermsService.findByIdOrThrow(
      legalEntityRecord?.defaultPaymentTermId ?? terms.paymentTermId,
    );
    const dueDate = await this.paymentTermRulesService.findFinalDueDate(paymentTerm, dto.documentDate);

    this.logger.log(
      `supplierBilling.create — supplier: ${dto.supplierId}, site: ${site.siteId ?? '-'}, due: ${dueDate}`,
    );
    return this.invoicesService.create(dto, {
      siteId: site.siteId ?? null,
      leCurrencyCode: site.leCurrencyCode,
      supplierCurrencyCode: terms.currencyCode,
      supplierCurrencyCodes: terms.currencyCodes,
      paymentTermId: paymentTerm.id,
      dueDate,
      partyTaxRegistrationId: terms.partyTaxRegistrationId,
      source,
    });
  }

  // Updates an invoice's header, moving its due date with its date under its payment term; a posted one is re-costed at
  // the edited rate and its holds are recomputed, in one transaction
  async update(dto: UpdateSupplierBillingDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesService.findEditableOrThrow(dto.id);
    this.assertNotReceiveWithInvoiceDraft(invoice);
    if (invoice.paymentTermId === null) {
      throw new BadRequestException({
        label: 'Nothing Owed',
        detail: `Invoice "${invoice.documentNumber}" is between sites of one of our companies; it has no payment term.`,
      });
    }
    const paymentTerm = await this.paymentTermsService.findByIdOrThrow(invoice.paymentTermId);
    const dueDate = await this.paymentTermRulesService.findFinalDueDate(
      paymentTerm,
      dto.documentDate ?? invoice.documentDate,
    );
    await this.invoicesService.assertUpdatable(invoice, dto, leCurrencyCode);
    return this.database.runInTransaction(async () => {
      const result = await this.recostingService.withPostedCosting(invoice, leCurrencyCode, () =>
        this.invoicesService.update(invoice, dto, dueDate),
      );
      await this.holdsService.sync(invoice.id, leCurrencyCode);
      await this.invoicesService.syncRefusalCredit(invoice);
      return result;
    });
  }

  // Posts a draft, settling the cost of the stock it invoices, landing its charges, computing its holds and moving its PO
  // lines' invoiced counters, and tells the purchases it invoices, in one transaction; a Receive with Invoice posts with its receipts
  async post(id: string, leCurrencyCode: string, postedBy: string | null): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesService.findDraftOrThrow(id, 'post');
    this.assertNotReceiveWithInvoiceDraft(invoice);
    await this.invoicesService.assertPostable(invoice, leCurrencyCode);
    await this.assertSupplierPostable(invoice);
    await this.database.runInTransaction(async () => {
      await this.postDraft(invoice, leCurrencyCode, postedBy);
      await this.notifyPurchases(invoice.id);
    });
    return { success: true, message: `Invoice "${invoice.documentNumber}" posted.` };
  }

  // Rejects posting an invoice of a supplier blocked from posting centrally or at the invoice's legal entity, or not
  // enrolled in that legal entity
  async assertSupplierPostable(invoice: SupplierBillingRow): Promise<void> {
    const supplier = await this.suppliersService.findByIdOrThrow(invoice.supplierId);
    const record = await this.supplierLeEnrollmentsService.findForSupplierAndLegalEntity(
      invoice.supplierId,
      invoice.legalEntityId,
    );
    const problem = !record?.isActive
      ? { label: 'Supplier Not In Legal Entity', detail: 'The supplier is not enrolled in this legal entity.' }
      : supplier.postingBlocked || record.postingBlocked
        ? { label: 'Supplier Posting Blocked', detail: "Posting this supplier's invoices is blocked." }
        : undefined;
    if (!problem) return;
    throw new BadRequestException({
      label: problem.label,
      detail: `${problem.detail} Invoice "${invoice.documentNumber}" cannot be posted.`,
    });
  }

  // Posts a checked draft on the payment term of the orders it invoices: settles the cost of the stock it invoices, lands
  // its charges, computes its holds and moves its PO lines' invoiced counters, in the caller's transaction
  async postDraft(invoice: SupplierBillingRow, leCurrencyCode: string, postedBy: string | null): Promise<void> {
    await this.followOrderPaymentTerm(invoice);
    await this.invoicesService.post(invoice, postedBy);
    await this.recostingService.revalue(invoice, leCurrencyCode, 'apply');
    await this.holdsService.sync(invoice.id, leCurrencyCode);
    await this.moveInvoicing(invoice.id, 'apply');
    await this.invoicesService.syncRefusalCredit(invoice);
  }

  // Cancels a draft or posted invoice; a posted one's PO line invoiced counters, costing and charges are reversed, and the
  // purchases it invoices are told, in one transaction
  async cancel(id: string, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesService.findEditableOrThrow(id);
    this.assertNotReceiveWithInvoiceDraft(invoice);
    await this.database.runInTransaction(async () => {
      if (invoice.status === SupplierBillingStatusValues.POSTED) {
        await this.moveInvoicing(invoice.id, 'reverse');
        await this.recostingService.revalue(invoice, leCurrencyCode, 'reverse');
      }
      await this.invoicesService.cancel(invoice);
      await this.invoicesService.syncRefusalCredit(invoice);
      await this.notifyPurchases(invoice.id);
    });
    return { success: true, message: `Invoice "${invoice.documentNumber}" cancelled.` };
  }

  // Releases an open hold of an invoice that is not cancelled, recording the releasing user
  async releaseHold(dto: ReleaseSupplierBillingHoldDto, userId: string): Promise<SuccessResponseDto> {
    if (!userId) throw new UnauthorizedException('A signed-in user is required to release a hold.');
    const invoice = await this.invoicesService.findEditableOrThrow(dto.supplierBillingId);
    return this.holdsService.release(invoice, dto, userId);
  }

  // Runs a change to an invoice's lines in the caller's transaction: a posted invoice's PO line invoiced counters and stock
  // costing are taken back before the change and applied again after it, the invoice follows its orders' payment term and
  // its holds are recomputed
  async changeLines<T>(invoice: SupplierBillingRow, leCurrencyCode: string, change: () => Promise<T>): Promise<T> {
    this.assertNotReceiveWithInvoiceDraft(invoice);
    return this.withPostedInvoicing(invoice, async () => {
      const result = await this.recostingService.withPostedCosting(invoice, leCurrencyCode, change);
      await this.followOrderPaymentTerm(invoice);
      await this.holdsService.sync(invoice.id, leCurrencyCode);
      await this.invoicesService.syncRefusalCredit(invoice);
      return result;
    });
  }

  // Puts what live invoices billed before the goods came on the lots a posted receipt brought, so their payment is no
  // longer held for them; each invoice is re-costed and its holds recomputed, in the caller's transaction
  async matchAwaitingGoods(goodsReceiptId: string, site: { siteId: string; leCurrencyCode: string }): Promise<void> {
    const receipts = await this.invoicesService.findInvoiceableGoodsReceiptRows({
      goodsReceiptId,
      siteId: site.siteId,
      excludeSelfInvoiced: true,
    });
    const awaiting = await this.linesService.findAwaitingGoods(receipts.map((receipt) => receipt.purchaseOrderItemId));
    for (const [supplierBillingId, lines] of Object.entries(_.groupBy(awaiting, 'supplierBillingId'))) {
      const invoice = await this.invoicesService.findDetailOrThrow(supplierBillingId);
      const open = await this.invoicesService.findInvoiceableGoodsReceiptRows({ goodsReceiptId, siteId: site.siteId });
      await this.changeLines(invoice, site.leCurrencyCode, () => this.linesService.matchToReceipts(lines, open));
    }
  }

  // Puts an invoice on the payment term of the POs its lines invoice, due by it from the invoice date, in the caller's
  // transaction; an invoice with no line on a PO keeps the legal entity's term
  async followOrderPaymentTerm(
    invoice: Pick<SupplierBillingRow, 'id' | 'documentNumber' | 'documentDate' | 'paymentTermId'>,
  ): Promise<void> {
    const paymentTermId = await this.invoicesService.findOrderPaymentTermId(invoice);
    if (!paymentTermId || paymentTermId === invoice.paymentTermId) return;
    const paymentTerm = await this.paymentTermsService.findByIdOrThrow(paymentTermId);
    const dueDate = await this.paymentTermRulesService.findFinalDueDate(paymentTerm, invoice.documentDate);
    await this.invoicesService.setPaymentTerm(invoice, paymentTermId, dueDate);
  }

  // Rejects a change to a draft Receive with Invoice, which is edited, posted and discarded with its receipts (409)
  assertNotReceiveWithInvoiceDraft(invoice: SupplierBillingRow): void {
    if (!invoice.isReceiveWithInvoice || invoice.status !== SupplierBillingStatusValues.DRAFT) return;
    this.purchasesRepository.rejectChangeOutside(
      `Invoice "${invoice.documentNumber}"`,
      'its goods in Receive with Invoice',
    );
  }

  // Returns the posted receipt lots (or items without lots) still to invoice, each primary-unit quantity also in its
  // item's display unit
  async findInvoiceableGoodsReceipts(
    filter: InvoiceableGoodsReceiptFilter,
    leCurrencyCode: string,
  ): Promise<InvoiceableGoodsReceiptWithDisplayDto[]> {
    const receipts = await this.invoicesService.findInvoiceableGoodsReceipts(filter, leCurrencyCode);
    return receipts.map(({ displayUnitRatios, ...receipt }) => ({
      ...receipt,
      display: this.uomConversionsService.toDisplayUomQuantities(
        {
          acceptedPrimaryQty: receipt.acceptedPrimaryQty,
          invoicedPrimaryQty: receipt.invoicedPrimaryQty,
          openPrimaryQty: receipt.openPrimaryQty,
        },
        displayUnitRatios,
      ),
    }));
  }

  // Deletes a draft invoice
  async delete(id: string): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesService.findDraftOrThrow(id, 'delete');
    this.assertNotReceiveWithInvoiceDraft(invoice);
    return this.invoicesService.delete(invoice);
  }

  // Runs a change in the caller's transaction; a posted invoice's PO line invoiced counters are taken back before the
  // change and moved again after it
  private async withPostedInvoicing<T>(invoice: SupplierBillingRow, change: () => Promise<T>): Promise<T> {
    if (invoice.status !== SupplierBillingStatusValues.POSTED) return change();
    await this.moveInvoicing(invoice.id, 'reverse');
    const result = await change();
    await this.moveInvoicing(invoice.id, 'apply');
    return result;
  }

  // Tells the purchases scheduled on the PO lines an invoice invoices that it moved, in the caller's transaction
  private async notifyPurchases(supplierBillingId: string): Promise<void> {
    const moves = await this.invoicesService.findInvoicingMoves(supplierBillingId);
    await this.purchaseProgressService.notifyOrderLines(moves.map((move) => move.purchaseOrderItemId));
  }

  // Moves the invoiced counters of the PO lines an invoice invoices, then those orders' statuses
  private async moveInvoicing(supplierBillingId: string, direction: 'apply' | 'reverse'): Promise<void> {
    const moves = await this.invoicesService.findInvoicingMoves(supplierBillingId);
    await this.purchaseOrderItemsService.applyInvoicing(moves, direction);
    await this.purchaseOrdersService.syncProgressOfItems(moves.map((move) => move.purchaseOrderItemId));
  }
}
