import type { SalesCreditNoteLineInput } from '@domain/customer-billing/dto/request/create-sales-credit-note.dto';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { SalesCreditNotesDomainService } from '@domain/customer-billing/services/sales-credit-notes.service';
import type { GoodsReceiptItemRow } from '@domain/goods-receipts/repositories/goods-receipt-items.repository';
import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import { formatISO } from 'date-fns';
import { type CustomerBilling, TransitLossBearerValues } from '@/db/schema';

// A line of the supplying company's invoice credited for what was lost, with the PO line the receiving site ordered it on
interface LossCreditLine {
  purchaseOrderItemId: string;
  orderPrimaryQty: string;
  input: SalesCreditNoteLineInput;
}

// What stock from another of our sites lost or had damaged on its way comes to once its receipt is posted: the receiving
// site's own loss within one company, or between two companies the loss of whichever the receipt names — the supplying
// company's is returned on the PO and credited on its invoice and on the receiving company's copy of it
@Injectable()
export class TransitLossesService {
  private readonly logger = new Logger(TransitLossesService.name);

  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly inboundDeliveriesService: InboundDeliveriesDomainService,
    private readonly customerBillingService: CustomerBillingDomainService,
    private readonly creditNotesService: SalesCreditNotesDomainService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly supplierBillingPaymentsService: SupplierBillingPaymentsDomainService,
  ) {}

  // Settles what a posted receipt of a shipped delivery wrote off, in the caller's transaction: on the supplying
  // company's loss its quantity is returned on the PO lines and both invoices are credited for it
  async settle(receipt: GoodsReceiptRow, items: GoodsReceiptItemRow[], userId: string): Promise<void> {
    const lost = items.filter((item) => item.writtenOffPrimaryQty > 0);
    if (lost.length === 0 || receipt.transitLossBorneBy !== TransitLossBearerValues.SUPPLYING) return;
    await this.purchaseOrderItemsService.applyReturn(
      lost.map((item) => ({
        purchaseOrderItemId: item.purchaseOrderItemId,
        returnedPrimaryQty: item.writtenOffPrimaryQty,
      })),
      'apply',
    );
    await this.creditLoss(receipt, lost, userId);
    await this.purchaseOrdersService.syncProgressOfItems(lost.map((item) => item.purchaseOrderItemId));
    this.logger.log(`Credited what ${receipt.grNumber} wrote off at the supplying company's cost`);
  }

  // Refuses posting a receipt that writes stock off without saying why, or — from another of our companies — without
  // saying whose loss it is; within one company the loss is simply the site's
  assertWriteOff(receipt: GoodsReceiptRow, items: GoodsReceiptItemRow[]): void {
    const lost = items.filter((item) => item.writtenOffPrimaryQty > 0);
    if (lost.length === 0) return;
    if (receipt.writeOffReason === null) {
      throw new BadRequestException({
        label: 'Reason Required',
        detail: `Say why stock is written off on "${receipt.grNumber}" before posting it.`,
        errors: [{ field: 'writeOffReason', message: 'Required' }],
      });
    }
    if (receipt.suppliedByOtherCompany && receipt.transitLossBorneBy === null) {
      throw new BadRequestException({
        label: 'Whose Loss',
        detail: 'This stock came from another of our companies; say whether what is written off is their loss or ours.',
        errors: [{ field: 'transitLossBorneBy', message: 'Choose whose loss it is' }],
      });
    }
    if (!receipt.suppliedByOtherCompany && receipt.transitLossBorneBy !== null) {
      throw new BadRequestException({
        label: 'Loss Within One Company',
        detail: 'Both sites belong to one company, so the loss is simply its own; clear whose loss it is.',
        errors: [{ field: 'transitLossBorneBy', message: 'Not asked within one company' }],
      });
    }
  }

  // The supplying site credits what was lost on the invoice it billed the delivery on, at the prices it invoiced; the
  // receiving site books that credit note against its copy, whose invoiced counters, holds and payment status follow
  private async creditLoss(receipt: GoodsReceiptRow, lost: GoodsReceiptItemRow[], userId: string): Promise<void> {
    const delivery = await this.inboundDeliveriesService.findDetailOrThrow(receipt.inboundDeliveryId);
    if (delivery.outboundDeliveryId === null) {
      throw new InternalServerErrorException(`${delivery.deliveryNumber} was not shipped by one of our sites.`);
    }
    const invoice = await this.customerBillingService.requireInvoiceOfDelivery(delivery.outboundDeliveryId);
    const fiscalYearStartMonth = await this.partiesService.findLegalEntityFiscalYearStart(invoice.legalEntityId);
    const creditDate = formatISO(new Date(receipt.receivedDate), { representation: 'date' });

    const { creditNote, lines } = await this.siteWorkspacesService.runAtSite(
      { siteId: invoice.siteId, legalEntityId: invoice.legalEntityId },
      async () => {
        const creditLines = await this.creditLinesOf(invoice, lost);
        const created = await this.creditNotesService.create({
          correctsInvoiceId: invoice.id,
          creditDate,
          fiscalYearStartMonth,
          lines: creditLines.map((line) => line.input),
          createdBy: userId,
        });
        return { creditNote: created, lines: creditLines };
      },
    );

    const billing = await this.supplierBillingService.findIntercompanyByCustomerBilling(invoice.id);
    if (!billing) {
      throw new ConflictException({
        label: 'Invoice Not Booked',
        detail: `${invoice.invoiceNumber} has no copy at the receiving company to credit.`,
      });
    }
    const lossOf = new Map(lines.map((line) => [line.input.correctsLineId, line]));
    const credit = await this.supplierBillingService.createIntercompanyCreditNote({
      correctsBillingId: billing.id,
      customerBillingId: creditNote.id,
      documentNumber: creditNote.invoiceNumber,
      documentDate: creditDate,
      subtotal: creditNote.subtotal,
      taxAmount: creditNote.taxAmount,
      totalAmount: creditNote.totalAmount,
      postedBy: userId,
      lines: creditNote.lines.flatMap((line) => {
        const loss = lossOf.get(line.correctsLineId);
        if (!loss) return [];
        return [
          {
            purchaseOrderItemId: loss.purchaseOrderItemId,
            inventoryItemId: line.inventoryItemId,
            uomId: line.uomId,
            primaryQty: line.stockQty,
            orderPrimaryQty: loss.orderPrimaryQty,
            unitPrice: line.unitPrice,
            taxAmount: line.taxAmount,
            lineTotal: line.taxableValue + line.taxAmount,
          },
        ];
      }),
    });
    await this.purchaseOrderItemsService.applyInvoicing(
      await this.supplierBillingService.findInvoicingMoves(credit.id),
      'reverse',
    );
    await this.supplierBillingHoldsService.sync(billing.id, billing.currencyCode);
    await this.supplierBillingPaymentsService.refreshPaymentStatus(billing.id);
  }

  // Each item lost as a line of the invoice: the invoice line of the delivery line its PO line went on, valued at what
  // the invoice charged per stock unit, rounded half up; read at the supplying site, which keeps the delivery
  private async creditLinesOf(invoice: CustomerBilling, lost: GoodsReceiptItemRow[]): Promise<LossCreditLine[]> {
    const [deliveryItems, invoiceLines] = await Promise.all([
      this.deliveriesService.findItemRows(invoice.outboundDeliveryId),
      this.customerBillingService.findLines(invoice.id),
    ]);
    return lost.map((item) => {
      const deliveryItem = deliveryItems.find(
        (candidate) => candidate.purchaseOrderItemId === item.purchaseOrderItemId,
      );
      const line =
        deliveryItem && invoiceLines.find((candidate) => candidate.outboundDeliveryItemId === deliveryItem.id);
      if (!line || line.stockQty === null) {
        throw new BadRequestException({
          label: 'Not on the Invoice',
          detail: `"${item.inventoryItemName}" is not on ${invoice.invoiceNumber}, so its loss can't be credited.`,
        });
      }
      // Pieces lost weigh their share of what the line was invoiced for
      const quantity =
        deliveryItem.packUomId === null
          ? new Decimal(item.writtenOffPrimaryQty)
          : new Decimal(line.stockQty)
              .times(item.writtenOffQuantity)
              .dividedBy(deliveryItem.quantity)
              .toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
      return {
        purchaseOrderItemId: item.purchaseOrderItemId,
        orderPrimaryQty: new Decimal(item.writtenOffPrimaryQty).toString(),
        input: {
          correctsLineId: line.id,
          stockQty: quantity.toString(),
          taxableValue: BigInt(
            quantity
              .times(line.taxableValue.toString())
              .dividedBy(line.stockQty)
              .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
              .toFixed(0),
          ),
        },
      };
    });
  }
}
