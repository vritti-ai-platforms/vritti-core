import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { type CurrencyCode, convertMinor, minorToMajor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import {
  computeFreeQty,
  lotMrpDiffers,
  type NewSupplierBillingHold,
  type SupplierBilling,
  type SupplierBillingHold,
  type SupplierBillingHoldCode,
  SupplierBillingHoldCodeValues,
  SupplierBillingHoldStatusValues,
} from '@/db/schema';
import { PurchaseOrderBillingHoldDto } from '../dto/entity/purchase-order-billing-hold.dto';
import type { ReleaseSupplierBillingHoldDto } from '../dto/request/release-supplier-billing-hold.dto';
import { SupplierBillingDomainRepository } from '../repositories/supplier-billing.repository';
import {
  type HoldInvoiceFacts,
  type HoldLineFacts,
  SupplierBillingHoldsDomainRepository,
  type TransferHoldLineFacts,
} from '../repositories/supplier-billing-holds.repository';

export const MIN_SHELF_LIFE_DAYS = 180;

export interface ComputedHold {
  supplierBillingLineId: string | null;
  code: SupplierBillingHoldCode;
  detail: string;
  blocksPayment: boolean;
}

export interface HoldChanges {
  inserts: NewSupplierBillingHold[];
  updates: { id: string; changes: Partial<NewSupplierBillingHold> }[];
}

@Injectable()
export class SupplierBillingHoldsDomainService {
  private readonly logger = new Logger(SupplierBillingHoldsDomainService.name);

  constructor(
    private readonly repository: SupplierBillingHoldsDomainRepository,
    private readonly invoicesRepository: SupplierBillingDomainRepository,
  ) {}

  // Recomputes an invoice's holds from its own lines, in the caller's transaction, and caches its open blocking count
  async sync(supplierBillingId: string, leCurrencyCode: string): Promise<number> {
    const invoice = await this.findInvoiceFactsOrThrow(supplierBillingId);
    const lines = await this.repository.findLineFacts(supplierBillingId);
    const transferLines = await this.repository.findTransferLineFacts(supplierBillingId);
    const existing = await this.repository.findByInvoice(supplierBillingId);
    const { inserts, updates } = this.plan(supplierBillingId, existing, [
      ...this.evaluate(invoice, lines, leCurrencyCode),
      ...this.evaluateTransfers(transferLines),
    ]);

    await this.repository.insertMany(inserts);
    for (const update of updates) await this.repository.update(update.id, update.changes);
    const openHoldCount = await this.repository.countOpenBlocking(supplierBillingId);
    await this.invoicesRepository.setOpenHoldCount(supplierBillingId, openHoldCount);
    if (inserts.length > 0 || updates.length > 0) {
      this.logger.log(`Supplier invoice ${supplierBillingId} holds synced — ${openHoldCount} open blocking`);
    }
    return openHoldCount;
  }

  // Releases an open hold with a reason, recording who released it and when, and recounts the invoice's open holds
  async release(
    invoice: Pick<SupplierBilling, 'id' | 'documentNumber'>,
    dto: ReleaseSupplierBillingHoldDto,
    releasedBy: string,
  ): Promise<SuccessResponseDto> {
    const hold = await this.findOnInvoiceOrThrow(invoice.id, dto.id);
    if (hold.status !== SupplierBillingHoldStatusValues.OPEN) {
      throw new BadRequestException({
        label: 'Hold Not Open',
        detail: `This hold is already ${hold.status.toLowerCase()}.`,
      });
    }
    await this.invoicesRepository.transaction(async () => {
      await this.repository.update(hold.id, {
        status: SupplierBillingHoldStatusValues.RELEASED,
        releasedBy,
        releasedAt: new Date(),
        releaseReason: dto.reason,
      });
      await this.invoicesRepository.setOpenHoldCount(invoice.id, await this.repository.countOpenBlocking(invoice.id));
    });
    this.logger.log(`Released hold ${hold.code} (${hold.id}) on supplier invoice ${invoice.documentNumber}`);
    return { success: true, message: `Hold released on invoice "${invoice.documentNumber}".` };
  }

  // Evaluates the hold causes of an invoice's item lines against their PO lines, receipts and the enrollment's tolerances
  evaluate(invoice: HoldInvoiceFacts, lines: HoldLineFacts[], leCurrencyCode: string): ComputedHold[] {
    const money = (minor: bigint, currencyCode: string) =>
      `${currencyCode} ${minorToMajor(minor, currencyCode as CurrencyCode)}`;
    const holds: ComputedHold[] = [];
    const linesByOrderLine = _.groupBy(lines, 'purchaseOrderItemId');

    for (const line of lines) {
      const onLine = (code: SupplierBillingHoldCode, detail: string, blocksPayment = true) =>
        holds.push({ supplierBillingLineId: line.supplierBillingLineId, code, detail, blocksPayment });
      const orderLineLines = linesByOrderLine[line.purchaseOrderItemId];

      // Price: beyond the percentage tolerance and the amount tolerance (in the legal entity's currency) both; an
      // estimated PO price is held to the estimated price tolerance instead, and never when the supplier has none
      const pricePct = line.poIsEstimatedPrice ? invoice.estimatedPriceTolerancePct : invoice.priceTolerancePct;
      const priceDifference = line.unitPrice - line.poUnitPrice;
      if (priceDifference !== 0n && pricePct !== null) {
        const absoluteDifference = priceDifference < 0n ? -priceDifference : priceDifference;
        const exceedsPercent =
          line.poUnitPrice === 0n ||
          new Decimal(absoluteDifference.toString()).div(line.poUnitPrice.toString()).times(100).gt(pricePct);
        const lineDifference = BigInt(
          new Decimal(absoluteDifference.toString())
            .times(line.invoicedQty)
            .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
            .toFixed(0),
        );
        const exceedsAmount =
          convertMinor(lineDifference, invoice.currencyCode, leCurrencyCode, invoice.exchangeRate) >
          invoice.amountTolerance;
        if (exceedsPercent && exceedsAmount) {
          onLine(
            SupplierBillingHoldCodeValues.PRICE_DIFFERS,
            `${line.poNumber} ${line.poIsEstimatedPrice ? 'estimates it' : 'prices it'} at ${money(line.poUnitPrice, invoice.currencyCode)}, the invoice at ${money(line.unitPrice, invoice.currencyCode)}.`,
          );
        }
      }

      // Quantity: invoiced + free on posted invoices and this one beyond the PO line's due quantity and its tolerance
      const invoicedHere = orderLineLines.reduce(
        (total, other) => total.plus(other.invoicedPrimaryQty).plus(other.freePrimaryQty),
        new Decimal(0),
      );
      const invoicedInAll = invoicedHere.plus(line.otherPostedInvoicedPrimaryQty);
      const due = new Decimal(line.poPrimaryUomQty).plus(line.poFreePrimaryQty).minus(line.poCancelledPrimaryQty);
      if (invoicedInAll.gt(due.times(new Decimal(100).plus(invoice.qtyTolerancePct)).div(100))) {
        onLine(
          SupplierBillingHoldCodeValues.INVOICED_MORE_THAN_ORDERED,
          `${invoicedInAll.toString()} primary units of ${line.poNumber} invoiced with free goods across invoices, ${due.toString()} due on the order.`,
        );
      }

      // Free goods: what this invoice invoices free on the PO line against what its scheme gives on what it invoices
      const invoicedQtyHere = orderLineLines.reduce((total, other) => total.plus(other.invoicedQty), new Decimal(0));
      const freeQtyHere = orderLineLines.reduce((total, other) => total.plus(other.freeQty), new Decimal(0));
      const schemeFreeQty = computeFreeQty(
        invoicedQtyHere.toNumber(),
        line.schemeBuyQty,
        line.schemeFreeQty,
        line.hasScheme,
      );
      if (freeQtyHere.lt(schemeFreeQty)) {
        onLine(
          SupplierBillingHoldCodeValues.FREE_SHORT,
          `Free ${freeQtyHere.toString()} on ${line.poNumber}; the scheme gives ${schemeFreeQty} on ${invoicedQtyHere.toString()} invoiced.`,
        );
      }

      // Rate: the invoice converts at another rate than the PO line's order
      if (!new Decimal(invoice.exchangeRate).eq(line.poExchangeRate)) {
        onLine(
          SupplierBillingHoldCodeValues.RATE_DIFFERS,
          `${line.poNumber} converts at ${line.poExchangeRate}, the invoice at ${invoice.exchangeRate}.`,
        );
      }

      // MRP: the invoiced lot came at another MRP than its order line ordered, which changes the margin its price leaves
      if (
        line.lotMrp !== null &&
        line.orderedMrp !== null &&
        line.orderedMrpCurrencyCode === leCurrencyCode &&
        lotMrpDiffers(line.lotMrp, line.orderedMrp, line.poUomQty, line.poPrimaryUomQty)
      ) {
        const lotMrpPerLineUnit = BigInt(
          new Decimal(line.lotMrp.toString())
            .times(line.poPrimaryUomQty)
            .div(line.poUomQty)
            .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
            .toFixed(0),
        );
        onLine(
          SupplierBillingHoldCodeValues.MRP_DIFFERS,
          `${line.poNumber} ordered it at MRP ${money(line.orderedMrp, leCurrencyCode)} per ${line.uomSymbol}; lot ${line.lotNumber} came at MRP ${money(lotMrpPerLineUnit, leCurrencyCode)}.`,
        );
      }

      // Shelf life: the invoiced lot had less than the minimum left when it was received; information only
      if (line.lotExpiryDate && line.receivedDate) {
        const shelfLifeDays = differenceInCalendarDays(parseISO(line.lotExpiryDate), parseISO(line.receivedDate));
        if (shelfLifeDays < MIN_SHELF_LIFE_DAYS) {
          onLine(
            SupplierBillingHoldCodeValues.SHORT_EXPIRY,
            `Lot ${line.lotNumber} had ${pluralize('day', shelfLifeDays, true)} of shelf life left on receipt; ${MIN_SHELF_LIFE_DAYS} are expected.`,
            false,
          );
        }
      }
    }
    return holds;
  }

  // Holds each line of another legal entity's invoice for a transfer issue until the receiving site has received or
  // written off all it bills from that issue, or the issue is taken back; the price is ours, so nothing else is checked
  evaluateTransfers(lines: TransferHoldLineFacts[]): ComputedHold[] {
    return lines.flatMap((line) => {
      if (line.issueReversed) return [];
      const settled = new Decimal(line.settledPrimaryQty);
      if (settled.gte(line.invoicedPrimaryQty)) return [];
      const unit = line.uomSymbol ? ` ${line.uomSymbol}` : '';
      return [
        {
          supplierBillingLineId: line.supplierBillingLineId,
          code: SupplierBillingHoldCodeValues.QTY_NOT_RECEIVED,
          detail: `${settled.toString()} of ${new Decimal(line.invoicedPrimaryQty).toString()}${unit} of ${line.inventoryItemName ?? 'the item'} from issue ${line.issueNumber} received or written off so far.`,
          blocksPayment: true,
        },
      ];
    });
  }

  // Plans the writes that bring an invoice's holds to the computed causes: a new cause opens a hold, a resolved one
  // reopens, a released one stays released unless its detail changed, and a cause that is gone resolves its hold
  plan(supplierBillingId: string, existing: SupplierBillingHold[], computed: ComputedHold[]): HoldChanges {
    const keyOf = (hold: { supplierBillingLineId: string | null; code: SupplierBillingHoldCode }) =>
      `${hold.supplierBillingLineId ?? ''}:${hold.code}`;
    const existingByKey = new Map(existing.map((hold) => [keyOf(hold), hold]));
    const computedKeys = new Set(computed.map(keyOf));
    const reopened = {
      status: SupplierBillingHoldStatusValues.OPEN,
      releasedBy: null,
      releasedAt: null,
      releaseReason: null,
    };
    const changes: HoldChanges = { inserts: [], updates: [] };

    for (const hold of computed) {
      const current = existingByKey.get(keyOf(hold));
      if (!current) {
        changes.inserts.push({ ...hold, supplierBillingId, status: SupplierBillingHoldStatusValues.OPEN });
        continue;
      }
      const isSameCause = current.detail === hold.detail && current.blocksPayment === hold.blocksPayment;
      if (current.status === SupplierBillingHoldStatusValues.RESOLVED) {
        changes.updates.push({
          id: current.id,
          changes: { ...reopened, detail: hold.detail, blocksPayment: hold.blocksPayment },
        });
      } else if (current.status === SupplierBillingHoldStatusValues.RELEASED) {
        if (!isSameCause) {
          changes.updates.push({
            id: current.id,
            changes: { ...reopened, detail: hold.detail, blocksPayment: hold.blocksPayment },
          });
        }
      } else if (!isSameCause) {
        changes.updates.push({ id: current.id, changes: { detail: hold.detail, blocksPayment: hold.blocksPayment } });
      }
    }

    for (const hold of existing) {
      if (computedKeys.has(keyOf(hold)) || hold.status === SupplierBillingHoldStatusValues.RESOLVED) continue;
      changes.updates.push({ id: hold.id, changes: { status: SupplierBillingHoldStatusValues.RESOLVED } });
    }
    return changes;
  }

  // Returns the open holds a purchase order's live invoices carry on lines invoicing it
  async findOpenForPurchaseOrder(purchaseOrderId: string): Promise<PurchaseOrderBillingHoldDto[]> {
    return (await this.repository.findOpenForPurchaseOrder(purchaseOrderId)).map(PurchaseOrderBillingHoldDto.from);
  }

  // Loads the invoice's rate and currency with its enrollment's tolerances, throwing when the invoice is out of reach
  private async findInvoiceFactsOrThrow(supplierBillingId: string): Promise<HoldInvoiceFacts> {
    const invoice = await this.repository.findInvoiceFacts(supplierBillingId);
    if (!invoice) throw new NotFoundException('Supplier invoice not found.');
    return invoice;
  }

  // Loads a hold of the given invoice, throwing when it is not on it
  private async findOnInvoiceOrThrow(supplierBillingId: string, id: string): Promise<SupplierBillingHold> {
    const hold = await this.repository.findOnInvoice(supplierBillingId, id);
    if (!hold) throw new NotFoundException('Invoice hold not found.');
    return hold;
  }
}
