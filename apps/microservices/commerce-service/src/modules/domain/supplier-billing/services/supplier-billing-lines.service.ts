import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  amountAtContent,
  contentInvoiced,
  GoodsReceiptStatusValues,
  type NewSupplierBillingLine,
  NO_CONTENT_PRICE,
  PurchaseInvoiceMatchingValues,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  type SupplierBilling,
  type SupplierBillingLine,
  type SupplierBillingLineType,
  SupplierBillingLineTypeValues,
  SupplierBillingSourceValues,
  selfInvoiced,
  supplierInvoiced,
} from '@/db/schema';
import { openDutyOf } from '../dto/entity/invoiceable-imports.dto';
import type { SupplierBillingLineFieldsDto } from '../dto/request/supplier-billing-line-fields.dto';
import {
  type InvoiceableGoodsReceiptRow,
  InvoiceableGoodsReceiptsRepository,
} from '../repositories/invoiceable-goods-receipts.repository';
import { InvoiceableImportsRepository } from '../repositories/invoiceable-imports.repository';
import { SupplierBillingDomainRepository } from '../repositories/supplier-billing.repository';
import {
  type SupplierBillingLineRow,
  SupplierBillingLinesDomainRepository,
} from '../repositories/supplier-billing-lines.repository';
import { splitLine, takeOpen } from './invoice-line-split';

export type InvoiceForLines = Pick<
  SupplierBilling,
  'id' | 'documentNumber' | 'status' | 'supplierId' | 'siteId' | 'currencyCode' | 'source'
>;

export interface PrepareLineOptions {
  excludeLineId?: string;
  allowDraftReceipt?: boolean;
}

export interface PreparedSupplierBillingLine {
  label: string;
  values: Omit<NewSupplierBillingLine, 'supplierBillingId'>;
}

interface LineAmounts {
  unitPrice: bigint;
  discountAmount: bigint;
  taxAmount: bigint;
}

const NO_IMPORT = { importConsignmentCostId: null, customsDeclarationId: null };

// Purchase orders the supplier does not have, or no longer has
const NOT_SENT_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.PENDING_APPROVAL,
  PurchaseOrderStatusValues.APPROVED,
  PurchaseOrderStatusValues.REJECTED,
  PurchaseOrderStatusValues.DRAFT,
  PurchaseOrderStatusValues.CANCELLED,
];

@Injectable()
export class SupplierBillingLinesDomainService {
  private readonly logger = new Logger(SupplierBillingLinesDomainService.name);

  constructor(
    private readonly repository: SupplierBillingLinesDomainRepository,
    private readonly invoicesRepository: SupplierBillingDomainRepository,
    private readonly invoiceableRepository: InvoiceableGoodsReceiptsRepository,
    private readonly importsRepository: InvoiceableImportsRepository,
  ) {}

  // Adds a prepared line and recomputes the invoice totals, in the caller's transaction
  async create(invoice: InvoiceForLines, line: PreparedSupplierBillingLine): Promise<SuccessResponseDto> {
    await this.repository.create({ ...line.values, supplierBillingId: invoice.id });
    await this.invoicesRepository.syncTotals(invoice.id);
    this.logger.log(`Added ${line.label} to supplier invoice ${invoice.documentNumber}`);
    return { success: true, message: `"${line.label}" added to invoice "${invoice.documentNumber}".` };
  }

  // Drafts one item line per receipt lot (or item without lots) for what is still open of it, at its PO line's price, in
  // the caller's transaction
  async draftFromReceipts(invoice: InvoiceForLines, receipts: InvoiceableGoodsReceiptRow[]): Promise<void> {
    const lines: PreparedSupplierBillingLine[] = [];
    for (const receipt of receipts) {
      lines.push(
        await this.prepare(invoice, {
          lineType: SupplierBillingLineTypeValues.ITEM,
          purchaseOrderItemId: receipt.purchaseOrderItemId,
          goodsReceiptItemId: receipt.goodsReceiptItemId,
          goodsReceiptLotId: receipt.goodsReceiptLotId,
          invoicedQty: SupplierBillingLinesDomainService.openQtyOf(receipt).toNumber(),
          freeQty: 0,
          unitPrice: CurrencyAmountDto.from(
            receipt.contentUnitPrice === null ? receipt.poUnitPrice : receipt.contentUnitPrice,
            receipt.poCurrencyCode,
          ),
          pricedByContent: receipt.contentUnitPrice !== null,
        }),
      );
    }
    await this.createMany(invoice, lines);
  }

  // Adds many prepared lines to an invoice in one insert and recomputes its totals once, in the caller's transaction
  async createMany(invoice: InvoiceForLines, lines: PreparedSupplierBillingLine[]): Promise<void> {
    if (lines.length === 0) return;
    await this.repository.createMany(lines.map((line) => ({ ...line.values, supplierBillingId: invoice.id })));
    await this.invoicesRepository.syncTotals(invoice.id);
    this.logger.log(`Added ${lines.length} lines to supplier invoice ${invoice.documentNumber}`);
  }

  // Replaces a line with a prepared one and recomputes the invoice totals, in the caller's transaction
  async update(invoice: InvoiceForLines, id: string, line: PreparedSupplierBillingLine): Promise<SuccessResponseDto> {
    await this.repository.update(id, line.values);
    await this.invoicesRepository.syncTotals(invoice.id);
    this.logger.log(`Updated ${line.label} on supplier invoice ${invoice.documentNumber}`);
    return { success: true, message: `"${line.label}" updated on invoice "${invoice.documentNumber}".` };
  }

  // Validates a line and works out what it stores. An item line invoices a posted receipt lot (or receipt item without
  // lots) of its PO line, on an order of the invoice's supplier, site and currency, within what live invoices have not
  // invoiced of it yet; a Receive with Invoice line may invoice the draft receipt its invoice created. A charge line books an amount
  // under a charge cost category
  async prepare(
    invoice: InvoiceForLines,
    fields: SupplierBillingLineFieldsDto,
    options: PrepareLineOptions = {},
  ): Promise<PreparedSupplierBillingLine> {
    const { excludeLineId, allowDraftReceipt = false } = options;
    this.assertAmountsInCurrency(
      { unitPrice: fields.unitPrice, discountAmount: fields.discountAmount, taxAmount: fields.taxAmount },
      invoice.currencyCode,
    );
    const currencyCode = invoice.currencyCode as CurrencyCode;
    const unitPrice = majorToMinor(fields.unitPrice.value, currencyCode, 'unitPrice');
    const discountAmount = fields.discountAmount
      ? majorToMinor(fields.discountAmount.value, currencyCode, 'discountAmount')
      : 0n;
    const taxAmount = fields.taxAmount ? majorToMinor(fields.taxAmount.value, currencyCode, 'taxAmount') : 0n;

    if (fields.lineType === SupplierBillingLineTypeValues.CHARGE) {
      this.assertDiscountWithinGross(unitPrice, discountAmount);
      return {
        label: fields.description ? fields.description : 'Delivery cost',
        values: {
          lineType: SupplierBillingLineTypeValues.CHARGE,
          purchaseOrderItemId: null,
          goodsReceiptItemId: null,
          goodsReceiptLotId: null,
          deliveryCostReceiptId: null,
          ...NO_IMPORT,
          inventoryItemId: null,
          uomId: null,
          invoicedQty: null,
          freeQty: null,
          invoicedPrimaryQty: null,
          freePrimaryQty: null,
          description: fields.description ?? null,
          unitPrice,
          discountAmount,
          taxAmount,
          lineTotal: unitPrice - discountAmount + taxAmount,
        },
      };
    }

    if (fields.lineType === SupplierBillingLineTypeValues.DELIVERY_COST) {
      this.assertDiscountWithinGross(unitPrice, discountAmount);
      return this.prepareDeliveryCost(invoice, fields, { unitPrice, discountAmount, taxAmount }, excludeLineId);
    }

    if (fields.lineType === SupplierBillingLineTypeValues.IMPORT_COST) {
      this.assertDiscountWithinGross(unitPrice, discountAmount);
      return this.prepareImportCost(invoice, fields, { unitPrice, discountAmount, taxAmount }, excludeLineId);
    }

    if (fields.lineType === SupplierBillingLineTypeValues.DUTY_REIMBURSEMENT) {
      this.assertDiscountWithinGross(unitPrice, discountAmount);
      return this.prepareDutyReimbursement(invoice, fields, { unitPrice, discountAmount, taxAmount }, excludeLineId);
    }

    if (!fields.goodsReceiptItemId) {
      return this.prepareAwaitingGoods(invoice, fields, { unitPrice, discountAmount, taxAmount }, options);
    }
    const goodsReceiptLotId = fields.goodsReceiptLotId ?? null;
    const receipt = await this.invoiceableRepository.findForLine(
      fields.goodsReceiptItemId,
      goodsReceiptLotId,
      excludeLineId,
    );
    if (!receipt) throw new NotFoundException('Goods receipt item not found.');
    if (receipt.purchaseOrderItemId !== fields.purchaseOrderItemId) {
      throw new BadRequestException({
        label: 'Receipt Not On Order Line',
        detail: `This receipt item of ${receipt.grNumber} counts another purchase order line.`,
        errors: [{ field: 'goodsReceiptItemId', message: 'Not on this order line' }],
      });
    }
    if (selfInvoiced(receipt) && invoice.source !== SupplierBillingSourceValues.SELF_INVOICED) {
      throw new BadRequestException({
        label: 'Self-Invoiced Order Line',
        detail: `This line of ${receipt.poNumber} is self-invoiced: its receipts are billed by our self-invoice, not the supplier's.`,
        errors: [{ field: 'goodsReceiptItemId', message: 'Billed by our self-invoice' }],
      });
    }
    if (receipt.poSupplierId !== invoice.supplierId || receipt.poSiteId !== invoice.siteId) {
      throw new BadRequestException({
        label: 'Different Supplier or Site',
        detail: `${receipt.poNumber} is not an order of this invoice's supplier at its site.`,
        errors: [{ field: 'purchaseOrderItemId', message: 'Another supplier or site' }],
      });
    }
    if (receipt.poCurrencyCode !== invoice.currencyCode) {
      throw new BadRequestException({
        label: 'Different Currency',
        detail: `${receipt.poNumber} is in ${receipt.poCurrencyCode}; this invoice covers only ${invoice.currencyCode} orders.`,
        errors: [{ field: 'purchaseOrderItemId', message: `Order in ${receipt.poCurrencyCode}` }],
      });
    }
    if (receipt.goodsReceiptStatus !== GoodsReceiptStatusValues.POSTED && !allowDraftReceipt) {
      throw new BadRequestException({
        label: 'Receipt Not Posted',
        detail: `Goods receipt ${receipt.grNumber} is a draft. Only posted receipts are invoiced.`,
        errors: [{ field: 'goodsReceiptItemId', message: 'Receipt not posted' }],
      });
    }
    if (receipt.lotCount > 0 && goodsReceiptLotId === null) {
      throw new BadRequestException({
        label: 'Lot Required',
        detail: `"${receipt.inventoryItemName}" was received in lots on ${receipt.grNumber}; pick the lot this line invoices.`,
        errors: [{ field: 'goodsReceiptLotId', message: 'Pick a lot' }],
      });
    }
    if (goodsReceiptLotId !== null && receipt.goodsReceiptLotId === null) {
      throw new BadRequestException({
        label: 'Lot Not On Receipt',
        detail: `The lot is not one of "${receipt.inventoryItemName}" on ${receipt.grNumber}.`,
        errors: [{ field: 'goodsReceiptLotId', message: 'Not on this receipt item' }],
      });
    }

    const invoicedQty = fields.invoicedQty as number;
    const freeQty = fields.freeQty as number;
    const primaryPerUnit = new Decimal(receipt.poPrimaryUomQty).div(receipt.poUomQty);
    const invoicedPrimaryQty = primaryPerUnit.times(invoicedQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
    const freePrimaryQty = primaryPerUnit.times(freeQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
    const openPrimaryQty = new Decimal(receipt.acceptedPrimaryQty).minus(receipt.invoicedPrimaryQty);
    if (invoicedPrimaryQty.plus(freePrimaryQty).gt(openPrimaryQty)) {
      const what = receipt.lotNumber ? `lot ${receipt.lotNumber}` : `"${receipt.inventoryItemName}"`;
      throw new BadRequestException({
        label: 'More Than Received',
        detail: `Only ${Decimal.max(0, openPrimaryQty).toString()} primary units of ${what} on ${receipt.grNumber} are left to invoice; invoiced and free together go beyond that.`,
        errors: [{ field: 'invoicedQty', message: 'More than left to invoice' }],
      });
    }

    const priced = fields.pricedByContent
      ? this.priceByContent(receipt, unitPrice, invoicedPrimaryQty, primaryPerUnit)
      : { ...NO_CONTENT_PRICE, contentQty: null, unitPrice, grossAmount: amountOf(unitPrice, invoicedQty) };
    const { grossAmount, ...price } = priced;
    this.assertDiscountWithinGross(grossAmount, discountAmount);
    return {
      label: receipt.inventoryItemName ?? 'Item',
      values: {
        lineType: SupplierBillingLineTypeValues.ITEM,
        purchaseOrderItemId: receipt.purchaseOrderItemId,
        goodsReceiptItemId: receipt.goodsReceiptItemId,
        goodsReceiptLotId,
        deliveryCostReceiptId: null,
        ...NO_IMPORT,
        inventoryItemId: receipt.inventoryItemId,
        uomId: receipt.uomId,
        invoicedQty,
        freeQty,
        invoicedPrimaryQty: invoicedPrimaryQty.toNumber(),
        freePrimaryQty: freePrimaryQty.toNumber(),
        description: fields.description ?? null,
        ...price,
        discountAmount,
        taxAmount,
        lineTotal: grossAmount - discountAmount + taxAmount,
      },
    };
  }

  // Validates an entered line and works out the lines it is stored as: one, or two when the supplier bills more of a
  // receipt than came — what was received on the receipt, and the rest on its order line, waiting for the goods
  async prepareEntered(
    invoice: InvoiceForLines,
    fields: SupplierBillingLineFieldsDto,
    options: PrepareLineOptions = {},
  ): Promise<PreparedSupplierBillingLine[]> {
    const isReceipt = fields.lineType === SupplierBillingLineTypeValues.ITEM && !!fields.goodsReceiptItemId;
    const receipt = isReceipt
      ? await this.invoiceableRepository.findForLine(
          fields.goodsReceiptItemId as string,
          fields.goodsReceiptLotId ?? null,
          options.excludeLineId,
        )
      : undefined;
    // Goods priced by their content are billed by what the lot holds, so there is no price for what did not come
    if (!receipt || fields.pricedByContent) return [await this.prepare(invoice, fields, options)];
    const billed = { invoicedQty: fields.invoicedQty as number, freeQty: fields.freeQty as number };
    const { taken, left } = takeOpen(billed, SupplierBillingLinesDomainService.openQtyOf(receipt));
    if (left.invoicedQty === 0 && left.freeQty === 0) return [await this.prepare(invoice, fields, options)];

    const awaiting = await this.prepare(
      invoice,
      { ...fields, goodsReceiptItemId: null, goodsReceiptLotId: null },
      options,
    );
    if (taken.invoicedQty === 0 && taken.freeQty === 0) return [awaiting];
    const primaryPerUnit = new Decimal(receipt.poPrimaryUomQty).div(receipt.poUomQty);
    const amounts = {
      unitPrice: awaiting.values.unitPrice,
      discountAmount: awaiting.values.discountAmount ?? 0n,
      taxAmount: awaiting.values.taxAmount ?? 0n,
      lineTotal: awaiting.values.lineTotal,
    };
    const [here, later] = splitLine({ ...billed, ...amounts }, [taken, left], primaryPerUnit);
    // The receipt's own checks run on what it covers
    await this.prepare(invoice, { ...fields, ...taken, discountAmount: undefined, taxAmount: undefined }, options);
    return [
      {
        label: awaiting.label,
        values: {
          ...awaiting.values,
          ...here,
          goodsReceiptItemId: receipt.goodsReceiptItemId,
          goodsReceiptLotId: receipt.goodsReceiptLotId,
        },
      },
      { label: awaiting.label, values: { ...awaiting.values, ...later } },
    ];
  }

  // Works out a line billing goods that are not received yet, on an order line of the invoice's supplier, site and
  // currency: one whose invoice is matched to the order, or of which something was received
  private async prepareAwaitingGoods(
    invoice: InvoiceForLines,
    fields: SupplierBillingLineFieldsDto,
    { unitPrice, discountAmount, taxAmount }: LineAmounts,
    { excludeLineId }: PrepareLineOptions,
  ): Promise<PreparedSupplierBillingLine> {
    const line = await this.invoiceableRepository.findOrderLine(fields.purchaseOrderItemId as string);
    if (!line) throw new NotFoundException('Purchase order line item not found.');
    if (line.poSupplierId !== invoice.supplierId || line.poSiteId !== invoice.siteId || line.fromOwnSite) {
      throw new BadRequestException({
        label: 'Different Supplier or Site',
        detail: `${line.poNumber} is not an order of this invoice's supplier at its site.`,
        errors: [{ field: 'purchaseOrderItemId', message: 'Another supplier or site' }],
      });
    }
    if (line.poCurrencyCode !== invoice.currencyCode) {
      throw new BadRequestException({
        label: 'Different Currency',
        detail: `${line.poNumber} is in ${line.poCurrencyCode}; this invoice covers only ${invoice.currencyCode} orders.`,
        errors: [{ field: 'purchaseOrderItemId', message: `Order in ${line.poCurrencyCode}` }],
      });
    }
    if (NOT_SENT_STATUSES.includes(line.poStatus)) {
      throw new BadRequestException({
        label: 'Order Not Sent',
        detail: `${line.poNumber} is not a sent order, so nothing of it is invoiced.`,
        errors: [{ field: 'purchaseOrderItemId', message: 'Order not sent' }],
      });
    }
    if (!supplierInvoiced(line)) {
      throw new BadRequestException({
        label: 'Not Billed Before the Goods',
        detail: `This line of ${line.poNumber} is billed with its goods or by our self-invoice, so it can't be invoiced before they are received.`,
        errors: [{ field: 'purchaseOrderItemId', message: 'Billed with its goods' }],
      });
    }
    if (line.contentUnitPrice !== null) {
      throw new BadRequestException({
        label: 'Priced by Content',
        detail: `"${line.inventoryItemName}" is billed by what each batch holds, so it can be invoiced only once received.`,
        errors: [{ field: 'invoicedQty', message: 'More than received' }],
      });
    }
    const isKept = excludeLineId !== undefined;
    const isReceived = new Decimal(line.receivedPrimaryQty).gt(0);
    if (!isKept && !isReceived && line.invoiceMatching === PurchaseInvoiceMatchingValues.GOODS_RECEIPT) {
      throw new BadRequestException({
        label: 'Nothing Received Yet',
        detail: `Invoices of this line of ${line.poNumber} are matched to what is received, and nothing is yet. To enter its invoice first, match it to the order on the purchase order line.`,
        errors: [{ field: 'purchaseOrderItemId', message: 'Nothing received' }],
      });
    }
    const invoicedQty = fields.invoicedQty as number;
    const freeQty = fields.freeQty as number;
    const primaryPerUnit = new Decimal(line.poPrimaryUomQty).div(line.poUomQty);
    const primaryOf = (quantity: number) =>
      primaryPerUnit.times(quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();
    const grossAmount = amountOf(unitPrice, invoicedQty);
    this.assertDiscountWithinGross(grossAmount, discountAmount);
    return {
      label: line.inventoryItemName ?? 'Item',
      values: {
        lineType: SupplierBillingLineTypeValues.ITEM,
        purchaseOrderItemId: line.purchaseOrderItemId,
        goodsReceiptItemId: null,
        goodsReceiptLotId: null,
        deliveryCostReceiptId: null,
        ...NO_IMPORT,
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        invoicedQty,
        freeQty,
        invoicedPrimaryQty: primaryOf(invoicedQty),
        freePrimaryQty: primaryOf(freeQty),
        description: fields.description ?? null,
        ...NO_CONTENT_PRICE,
        contentQty: null,
        unitPrice,
        discountAmount,
        taxAmount,
        lineTotal: grossAmount - discountAmount + taxAmount,
      },
    };
  }

  // Refuses what a line bills of goods not received, or takes that back; the invoice keeps the line as printed
  async setRefused(invoice: InvoiceForLines, line: SupplierBillingLine, isRefused: boolean): Promise<void> {
    if (line.lineType !== SupplierBillingLineTypeValues.ITEM || line.goodsReceiptItemId !== null) {
      throw new BadRequestException({
        label: 'Goods Received',
        detail: 'Only what is billed and not received can be refused. Change the quantity of a line whose goods came.',
      });
    }
    await this.repository.update(line.id, { isRefused });
    this.logger.log(`${isRefused ? 'Refused' : 'Kept'} line ${line.id} on supplier invoice ${invoice.documentNumber}`);
  }

  // Returns the lines of live supplier invoices billing goods of the given order lines before they were received
  findAwaitingGoods(purchaseOrderItemIds: string[]): Promise<SupplierBillingLine[]> {
    return this.repository.findAwaitingGoods(_.uniq(purchaseOrderItemIds));
  }

  // Puts lines billing goods before they came on the receipt lots that brought them, oldest line first, each lot for what
  // is open of it, in the caller's transaction; what still did not come stays waiting on a line of its own
  async matchToReceipts(lines: SupplierBillingLine[], receipts: InvoiceableGoodsReceiptRow[]): Promise<void> {
    const open = new Map(
      receipts.map((receipt) => [receipt, SupplierBillingLinesDomainService.openQtyOf(receipt)] as const),
    );
    for (const line of lines) {
      let left = { invoicedQty: line.invoicedQty as number, freeQty: line.freeQty as number };
      const billed = left;
      const matched: { receipt: InvoiceableGoodsReceiptRow; taken: typeof left }[] = [];
      for (const receipt of receipts.filter((row) => row.purchaseOrderItemId === line.purchaseOrderItemId)) {
        const openQty = open.get(receipt) as Decimal;
        const { taken, left: rest } = takeOpen(left, openQty);
        if (taken.invoicedQty === 0 && taken.freeQty === 0) continue;
        matched.push({ receipt, taken });
        open.set(receipt, openQty.minus(taken.invoicedQty).minus(taken.freeQty));
        left = rest;
      }
      if (matched.length === 0) continue;
      const isWaiting = left.invoicedQty > 0 || left.freeQty > 0;
      const [{ receipt: sample }] = matched;
      const parts = splitLine(
        { ...line, ...billed },
        [...matched.map(({ taken }) => taken), ...(isWaiting ? [left] : [])],
        new Decimal(sample.poPrimaryUomQty).div(sample.poUomQty),
      );
      const { id, createdAt: _createdAt, updatedAt: _updatedAt, organizationId: _organizationId, ...kept } = line;
      const rows = parts.map((part, index) => ({
        ...kept,
        ...part,
        goodsReceiptItemId: matched[index]?.receipt.goodsReceiptItemId ?? null,
        goodsReceiptLotId: matched[index]?.receipt.goodsReceiptLotId ?? null,
      }));
      await this.repository.update(id, rows[0]);
      if (rows.length > 1) await this.repository.createMany(rows.slice(1));
      this.logger.log(`Matched line ${id} billing goods in advance to ${matched.length} receipt lots`);
    }
  }

  // Returns an invoice's lines with the item, units, order, receipt lot and delivery cost they name, in entry order
  findByInvoice(supplierBillingId: string): Promise<SupplierBillingLineRow[]> {
    return this.repository.findByInvoice(supplierBillingId);
  }

  // Loads a line only when it is on the invoice, throwing otherwise
  async findOnInvoiceOrThrow(supplierBillingId: string, id: string): Promise<SupplierBillingLine> {
    const line = await this.repository.findOnInvoice(supplierBillingId, id);
    if (!line) throw new NotFoundException('Invoice line not found.');
    return line;
  }

  // Removes a line with its holds and recomputes the invoice totals, in the caller's transaction
  async delete(invoice: InvoiceForLines, id: string): Promise<SuccessResponseDto> {
    await this.repository.delete(id);
    await this.invoicesRepository.syncTotals(invoice.id);
    this.logger.log(`Removed line ${id} from supplier invoice ${invoice.documentNumber}`);
    return { success: true, message: `Line removed from invoice "${invoice.documentNumber}".` };
  }

  // Removes every line of an invoice and recomputes its totals once, in the caller's transaction
  async deleteAll(invoice: InvoiceForLines): Promise<void> {
    await this.repository.deleteByInvoice(invoice.id);
    await this.invoicesRepository.syncTotals(invoice.id);
    this.logger.log(`Removed every line from supplier invoice ${invoice.documentNumber}`);
  }

  // Prices an item line by what its lot holds: the content of what it invoices at the price entered for the content, and
  // what that makes one of the order line's unit cost
  private priceByContent(
    receipt: InvoiceableGoodsReceiptRow,
    contentUnitPrice: bigint,
    invoicedPrimaryQty: Decimal,
    primaryPerUnit: Decimal,
  ): Pick<PreparedSupplierBillingLine['values'], 'contentUomId' | 'contentUnitPrice' | 'contentQty' | 'unitPrice'> & {
    grossAmount: bigint;
  } {
    const { contentUomId, contentUomDecimals, lotUomQty, lotPrimaryUomQty } = receipt;
    if (contentUomId === null || contentUomDecimals === null || lotUomQty === null || lotPrimaryUomQty === null) {
      throw new BadRequestException({
        label: 'Not Priced by Content',
        detail: `${receipt.poNumber} prices "${receipt.inventoryItemName}" itself, not its content. Enter the price of one ${receipt.uomSymbol}.`,
        errors: [{ field: 'unitPrice', message: `Per ${receipt.uomSymbol}` }],
      });
    }
    const size = { uomQty: lotUomQty, primaryUomQty: lotPrimaryUomQty };
    const { contentQty, amount } = contentInvoiced(contentUnitPrice, invoicedPrimaryQty, size, contentUomDecimals);
    return {
      contentUomId,
      contentUnitPrice,
      contentQty,
      unitPrice: amountAtContent(contentUnitPrice, primaryPerUnit, size),
      grossAmount: amount,
    };
  }

  // Works out a line settling a delivery cost: the amount invoiced for a quantity of what a goods receipt took of
  // freight, insurance or customs, owed to the invoice's supplier at its site in whatever currency the supplier bills,
  // within what the invoice's other lines and posted invoices have left to settle
  private async prepareDeliveryCost(
    invoice: InvoiceForLines,
    fields: SupplierBillingLineFieldsDto,
    amounts: { unitPrice: bigint; discountAmount: bigint; taxAmount: bigint },
    excludeLineId: string | undefined,
  ): Promise<PreparedSupplierBillingLine> {
    const receipt = await this.repository.findDeliveryCostReceipt(fields.deliveryCostReceiptId as string);
    if (!receipt) throw new NotFoundException('Delivery cost not found.');
    if (receipt.payeeSupplierId !== invoice.supplierId || (invoice.siteId && receipt.poSiteId !== invoice.siteId)) {
      throw new BadRequestException({
        label: 'Owed to Another Supplier or Site',
        detail: `This delivery cost on ${receipt.poNumber} is not owed to this invoice's supplier at its site.`,
        errors: [{ field: 'deliveryCostReceiptId', message: 'Another supplier or site' }],
      });
    }
    const quantity = new Decimal(fields.invoicedQty as number);
    const settledHere = await this.repository.findSettledOnInvoice(invoice.id, receipt.id, excludeLineId);
    const open = new Decimal(receipt.quantity).minus(receipt.clearedQuantity).minus(settledHere);
    if (quantity.gt(open)) {
      throw new BadRequestException({
        label: 'More Than Received',
        detail: `Only ${Decimal.max(0, open).toString()} ${receipt.primaryUomSymbol} of "${receipt.inventoryItemName}" on ${receipt.grNumber} are left to settle this delivery cost for.`,
        errors: [{ field: 'invoicedQty', message: 'More than left to settle' }],
      });
    }
    return {
      label: fields.description ? fields.description : `Delivery cost on ${receipt.grNumber}`,
      values: {
        lineType: SupplierBillingLineTypeValues.DELIVERY_COST,
        purchaseOrderItemId: null,
        goodsReceiptItemId: null,
        goodsReceiptLotId: null,
        deliveryCostReceiptId: receipt.id,
        ...NO_IMPORT,
        inventoryItemId: null,
        uomId: null,
        invoicedQty: null,
        freeQty: null,
        invoicedPrimaryQty: quantity.toNumber(),
        freePrimaryQty: null,
        description: fields.description ?? null,
        unitPrice: amounts.unitPrice,
        discountAmount: amounts.discountAmount,
        taxAmount: amounts.taxAmount,
        lineTotal: amounts.unitPrice - amounts.discountAmount + amounts.taxAmount,
      },
    };
  }

  // Works out a line settling a cost of an import consignment in full, billed by the invoice's supplier at its site and
  // settled by no other live invoice line
  private async prepareImportCost(
    invoice: InvoiceForLines,
    fields: SupplierBillingLineFieldsDto,
    amounts: LineAmounts,
    excludeLineId: string | undefined,
  ): Promise<PreparedSupplierBillingLine> {
    const cost = await this.importsRepository.findCost(fields.importConsignmentCostId as string);
    if (!cost) throw new NotFoundException('Import cost not found.');
    if (cost.payeeSupplierId !== invoice.supplierId || (invoice.siteId && cost.siteId !== invoice.siteId)) {
      throw new BadRequestException({
        label: 'Owed to Another Supplier or Site',
        detail: `This cost of "${cost.consignmentNumber}" is not billed by this invoice's supplier at its site.`,
        errors: [{ field: 'importConsignmentCostId', message: 'Another supplier or site' }],
      });
    }
    if (await this.importsRepository.isSettled(cost.id, excludeLineId)) {
      throw new ConflictException({
        label: 'Already Invoiced',
        detail: `Another invoice line settles this cost of "${cost.consignmentNumber}".`,
        errors: [{ field: 'importConsignmentCostId', message: 'Already invoiced' }],
      });
    }
    return {
      label: fields.description ? fields.description : `Import cost of ${cost.consignmentNumber}`,
      values: {
        ...amountLine(SupplierBillingLineTypeValues.IMPORT_COST, fields.description, amounts),
        importConsignmentCostId: cost.id,
      },
    };
  }

  // Works out a line asking back the duty the invoice's supplier paid customs for us, in the currency customs charged
  // and within what no other live invoice line asks back
  private async prepareDutyReimbursement(
    invoice: InvoiceForLines,
    fields: SupplierBillingLineFieldsDto,
    amounts: LineAmounts,
    excludeLineId: string | undefined,
  ): Promise<PreparedSupplierBillingLine> {
    const duty = await this.importsRepository.findDutyOf(fields.customsDeclarationId as string, excludeLineId);
    if (!duty) throw new NotFoundException('Customs declaration not found.');
    if (duty.agentSupplierId !== invoice.supplierId || (invoice.siteId && duty.siteId !== invoice.siteId)) {
      throw new BadRequestException({
        label: 'Paid by Another Agent',
        detail: `Customs declaration "${duty.declarationNumber}" was not paid by this invoice's supplier at its site.`,
        errors: [{ field: 'customsDeclarationId', message: 'Another agent or site' }],
      });
    }
    if (duty.currencyCode !== invoice.currencyCode) {
      throw new BadRequestException({
        label: 'Different Currency',
        detail: `Customs charged "${duty.declarationNumber}" in ${duty.currencyCode}; it is asked back on an invoice in ${duty.currencyCode}.`,
        errors: [{ field: 'customsDeclarationId', message: `Paid in ${duty.currencyCode}` }],
      });
    }
    if (amounts.unitPrice - amounts.discountAmount > openDutyOf(duty)) {
      const open = CurrencyAmountDto.from(openDutyOf(duty), duty.currencyCode);
      throw new BadRequestException({
        label: 'More Than Customs Charged',
        detail: `Only ${open.currency} ${open.value} of the duty on "${duty.declarationNumber}" is left to ask back.`,
        errors: [{ field: 'unitPrice', message: `At most ${open.currency} ${open.value}` }],
      });
    }
    return {
      label: fields.description ? fields.description : `Duty of ${duty.consignmentNumber}`,
      values: {
        ...amountLine(SupplierBillingLineTypeValues.DUTY_REIMBURSEMENT, fields.description, amounts),
        customsDeclarationId: duty.id,
      },
    };
  }

  // Every amount on a line is in the invoice's currency
  private assertAmountsInCurrency(
    amounts: Record<string, CurrencyAmountDto | null | undefined>,
    currencyCode: string,
  ): void {
    const foreignField = Object.keys(amounts).find((field) => {
      const amount = amounts[field];
      return amount != null && amount.currency !== currencyCode;
    });
    if (!foreignField) return;
    throw new BadRequestException({
      label: 'Wrong currency',
      detail: `The invoice is in ${currencyCode}; enter every amount on its lines in ${currencyCode}.`,
      errors: [{ field: foreignField, message: `Must be in ${currencyCode}` }],
    });
  }

  // A discount takes off at most what the line invoices before tax
  private assertDiscountWithinGross(grossAmount: bigint, discountAmount: bigint): void {
    if (discountAmount <= grossAmount) return;
    throw new BadRequestException({
      label: 'Discount too large',
      detail: 'The discount is more than what the line invoices before it.',
      errors: [{ field: 'discountAmount', message: 'More than the invoiced amount' }],
    });
  }

  // What is still open to invoice of a receipt lot in its PO line's unit, rounded down so it never invoices more
  static openQtyOf(receipt: InvoiceableGoodsReceiptRow): Decimal {
    return new Decimal(receipt.acceptedPrimaryQty)
      .minus(receipt.invoicedPrimaryQty)
      .times(receipt.poUomQty)
      .dividedBy(receipt.poPrimaryUomQty)
      .toDecimalPlaces(3, Decimal.ROUND_DOWN);
  }
}

// Stores a line that charges one amount and names neither goods nor a quantity of them
function amountLine(
  lineType: SupplierBillingLineType,
  description: string | null | undefined,
  { unitPrice, discountAmount, taxAmount }: LineAmounts,
): PreparedSupplierBillingLine['values'] {
  return {
    lineType,
    purchaseOrderItemId: null,
    goodsReceiptItemId: null,
    goodsReceiptLotId: null,
    deliveryCostReceiptId: null,
    ...NO_IMPORT,
    inventoryItemId: null,
    uomId: null,
    invoicedQty: null,
    freeQty: null,
    invoicedPrimaryQty: null,
    freePrimaryQty: null,
    description: description ? description : null,
    unitPrice,
    discountAmount,
    taxAmount,
    lineTotal: unitPrice - discountAmount + taxAmount,
  };
}

function amountOf(unitPrice: bigint, quantity: Decimal.Value): bigint {
  return BigInt(new Decimal(unitPrice.toString()).times(quantity).toFixed(0, Decimal.ROUND_HALF_UP));
}
