import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationException,
} from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { isBefore, parseISO } from 'date-fns';
import {
  amountAtContent,
  type ContentPrice,
  completesDelivery,
  computeFreeQty,
  convertMinorAt,
  type DeliveredQuantity,
  type ExchangeRatio,
  type FrozenPriceStep,
  inventoryItems,
  type LinePriceSource,
  LinePriceSourceValues,
  PurchaseConfirmationValues,
  type PurchaseLineControls,
  type PurchaseOrder,
  type PurchaseOrderItem,
  type PurchaseOrderScheduleLine,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  purchaseControlsErrors,
  purchaseOrderItems,
  type ReceiptDeliveryCompletion,
  ReceiptDeliveryCompletionValues,
  reachesDue,
  receivedDirectly,
} from '@/db/schema';
import { PurchaseOrderItemDto, type PurchaseOrderItemWithRatiosDto } from '../dto/entity/purchase-order-item.dto';
import type { AddPurchaseOrderItemDto } from '../dto/request/add-purchase-order-item.dto';
import type { SetPurchaseOrderItemControlsDto } from '../dto/request/set-purchase-order-item-controls.dto';
import type { UpdatePurchaseOrderItemDto } from '../dto/request/update-purchase-order-item.dto';
import {
  type PurchaseOrderItemRow,
  PurchaseOrderItemsDomainRepository,
  type PurchaseOrderLineKey,
} from '../repositories/purchase-order-items.repository';
import {
  type AllocationScheduledQuantity,
  PurchaseOrderScheduleLinesDomainService,
} from './purchase-order-schedule-lines.service';

export type LinedPurchaseOrder = Pick<PurchaseOrder, 'poNumber' | 'status'> & { hasPostedGoodsReceipt: boolean };

export type PricedPurchaseOrder = Pick<PurchaseOrder, 'currencyCode' | 'conversionRates'>;

export type LineTaxDateChange = { taxDate?: string; followPoTaxDate?: boolean };

export type ControlledPurchaseOrder = Pick<PurchaseOrder, 'id' | 'poNumber' | 'ordering' | 'supplyingSiteId'>;

export type PurchaseOrderLinesContext = LinedPurchaseOrder &
  PricedPurchaseOrder &
  ControlledPurchaseOrder &
  Pick<PurchaseOrder, 'orderDate' | 'taxDate'>;

export interface FreeGoodsScheme {
  buyQty: number | null;
  freeQty: number | null;
  hasScheme: boolean;
}

export interface NewPurchaseOrderLine {
  inventoryItemId: string;
  uomId: string;
  mrpId: string | null;
  expectedDeliveryDate: string;
  primaryUomQty: number;
  scheme: FreeGoodsScheme;
  supplierCurrencies: string[];
  // Where the entered price came from
  priceSource: LinePriceSource;
}

// What an order line charges for its item's content, with the item's usual content when it was ordered
export type LineContentPrice = Omit<ContentPrice, 'symbol'>;

// A line's price for one of its unit, and what it charges for the content when it was agreed for that
interface LinePrice {
  unitPrice: bigint;
  contentPrice: LineContentPrice | null;
}

export interface OrderedPurchaseOrderLine {
  inventoryItemId: string;
  uomId: string;
  mrpId: string | null;
  unitPrice: bigint | CurrencyAmountDto;
  // What it charges for the content in the PO's currency, null for a price of the goods themselves
  contentPrice: LineContentPrice | null;
  // Where the price came from; null when the line carries none, or it is not known
  priceSource: LinePriceSource | null;
  scheme: FreeGoodsScheme;
  scheduleLines: AllocationScheduledQuantity[];
}

export interface ChangedPurchaseOrderLine {
  mrpId: string | null;
  primaryUomQty: number;
  scheme: FreeGoodsScheme;
  supplierCurrencies: string[];
}

export interface PurchaseOrderItemReceiptMove {
  purchaseOrderItemId: string;
  acceptedPrimaryQty: number;
  rejectedPrimaryQty: number;
}

export interface PurchaseOrderItemInvoicingMove {
  purchaseOrderItemId: string;
  invoicedPrimaryQty: number;
}

export type CounterDirection = 'apply' | 'reverse';

// What the supplying company's catalog charges for a PO line: the price of a stock unit and the steps that came to it
export interface CatalogLinePrice {
  stockUnitPrice: bigint;
  priceSteps: FrozenPriceStep[];
}

type LineAmounts = Pick<
  PurchaseOrderItem,
  | 'unitPrice'
  | 'totalPrice'
  | 'primaryUomUnitPrice'
  | 'contentUomId'
  | 'contentUnitPrice'
  | 'contentUomQty'
  | 'contentPrimaryUomQty'
>;

@Injectable()
export class PurchaseOrderItemsDomainService {
  private readonly logger = new Logger(PurchaseOrderItemsDomainService.name);

  private static readonly EDITABLE_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.DRAFT,
    PurchaseOrderStatusValues.SENT,
    PurchaseOrderStatusValues.CONFIRMED,
  ];

  private static readonly SENT_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.SENT,
    PurchaseOrderStatusValues.CONFIRMED,
    PurchaseOrderStatusValues.DELIVERY_COMPLETED,
  ];

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
  };
  private static readonly FIELD_MAP: FieldMap = {
    ...PurchaseOrderItemsDomainService.SEARCH_FIELD_MAP,
    inventoryItemId: { column: purchaseOrderItems.inventoryItemId, type: 'string' },
    expectedDeliveryDate: { column: purchaseOrderItems.expectedDeliveryDate, type: 'string' },
    taxDate: { column: purchaseOrderItems.taxDate, type: 'string' },
    uomQty: { column: purchaseOrderItems.uomQty, type: 'number' },
    receivedPrimaryQty: { column: purchaseOrderItems.receivedPrimaryQty, type: 'number' },
    invoicedPrimaryQty: { column: purchaseOrderItems.invoicedPrimaryQty, type: 'number' },
    unitPrice: { column: purchaseOrderItems.unitPrice, type: 'number' },
    totalPrice: { column: purchaseOrderItems.totalPrice, type: 'number' },
  };

  constructor(
    private readonly repository: PurchaseOrderItemsDomainRepository,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
  ) {}

  // Adds a line priced in the PO currency, converting another quoted currency at the PO's rate for it, keeping the
  // supplier's code and name for the item; its confirmation and invoicing are the supplier's unless given
  async addItem(
    po: PurchaseOrderLinesContext,
    dto: AddPurchaseOrderItemDto & { contentPrice: LineContentPrice | null },
    line: NewPurchaseOrderLine,
  ): Promise<PurchaseOrderItem> {
    this.assertLinesEditable(po);
    this.assertDeliveryNotBeforeOrder(po, line.expectedDeliveryDate);

    const quotedCurrency = dto.unitPrice.currency;
    const quotedPrice = majorToMinor(dto.unitPrice.value, quotedCurrency as CurrencyCode, 'unitPrice');
    const isQuotedInPoCurrency = quotedCurrency === po.currencyCode;
    const quoted: LinePrice = { unitPrice: quotedPrice, contentPrice: dto.contentPrice };
    const price = isQuotedInPoCurrency
      ? quoted
      : this.convertPrice(
          quoted,
          quotedCurrency,
          po.currencyCode,
          dto.uomQty,
          line.primaryUomQty,
          this.conversionRateOrThrow(po, quotedCurrency, line.supplierCurrencies),
        );
    await this.assertNotOnPurchaseOrder(po.id, {
      inventoryItemId: line.inventoryItemId,
      uomId: line.uomId,
      mrpId: line.mrpId,
      unitPrice: price.unitPrice,
      contentUnitPrice: contentUnitPriceOf(price),
      schemeBuyQty: line.scheme.buyQty,
      schemeFreeQty: line.scheme.freeQty,
    });

    const controls = this.chosenControls(po, await this.findDefaultControls(po, line), dto);
    const supplierItem = await this.repository.findSupplierItemCopy(po.id, line.inventoryItemId, line.uomId);
    const created = await this.repository.create({
      purchaseOrderId: po.id,
      inventoryItemId: line.inventoryItemId,
      ...supplierItem,
      ...controls,
      expectedDeliveryDate: line.expectedDeliveryDate,
      taxDate: po.taxDate,
      isTaxDateOverridden: false,
      uomId: line.uomId,
      mrpId: line.mrpId,
      uomQty: dto.uomQty,
      primaryUomQty: line.primaryUomQty,
      ...this.lineAmounts(price, dto.uomQty, line.primaryUomQty),
      isEstimatedPrice: dto.isEstimatedPrice ?? false,
      priceSource: line.priceSource,
      currencyCode: po.currencyCode,
      sourceCurrencyCode: isQuotedInPoCurrency ? null : quotedCurrency,
      sourceUnitPrice: isQuotedInPoCurrency ? null : quotedPrice,
      sourceContentUnitPrice: isQuotedInPoCurrency ? null : contentUnitPriceOf(quoted),
      ...this.schemeColumns(line.scheme, dto.uomQty, line.primaryUomQty),
    });
    await this.scheduleLinesService.addManual(created.id, {
      deliveryDate: line.expectedDeliveryDate,
      uomQty: dto.uomQty,
      primaryUomQty: line.primaryUomQty,
    });
    this.logger.log(`Added item ${line.inventoryItemId} to PO ${po.poNumber}`);
    return created;
  }

  // Adds ordered lines to a PO priced in its currency (minor units, or an amount in it), each scheduled once per
  // allocation it orders and confirmed and invoiced as the supplier's buying terms say; a line on the same item, unit, price and scheme as one already on the PO merges into it, which
  // grows by its schedule lines. Returns the lines it created or grew
  async addOrMergeLines(
    po: PurchaseOrderLinesContext,
    lines: OrderedPurchaseOrderLine[],
  ): Promise<PurchaseOrderItem[]> {
    this.assertLinesEditable(po);
    for (const line of lines) {
      for (const scheduleLine of line.scheduleLines) this.assertDeliveryNotBeforeOrder(po, scheduleLine.deliveryDate);
    }
    const existing = await this.repository.query.findMany({ where: { purchaseOrderId: po.id } });
    const lineByKey = new Map(existing.map((line) => [this.lineKey(line), line]));
    const touched = new Map<string, PurchaseOrderItem>();
    const grownIds = new Set<string>();

    for (const line of lines) {
      const price: LinePrice = {
        unitPrice: this.orderedUnitPrice(po, line.unitPrice),
        contentPrice: line.contentPrice,
      };
      const key = this.lineKey({
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        mrpId: line.mrpId,
        unitPrice: price.unitPrice,
        contentUnitPrice: contentUnitPriceOf(price),
        schemeBuyQty: line.scheme.buyQty,
        schemeFreeQty: line.scheme.freeQty,
      });
      const match = lineByKey.get(key);
      if (match) {
        await this.scheduleLinesService.addForAllocations(match.id, line.scheduleLines);
        touched.set(match.id, match);
        grownIds.add(match.id);
        continue;
      }
      const scheduled = this.scheduledTotals(line.scheduleLines);
      const supplierItem = await this.repository.findSupplierItemCopy(po.id, line.inventoryItemId, line.uomId);
      const controls = await this.findDefaultControls(po, line);
      const created = await this.repository.create({
        purchaseOrderId: po.id,
        inventoryItemId: line.inventoryItemId,
        ...supplierItem,
        ...controls,
        expectedDeliveryDate: scheduled.deliveryDate,
        taxDate: po.taxDate,
        isTaxDateOverridden: false,
        uomId: line.uomId,
        mrpId: line.mrpId,
        uomQty: scheduled.uomQty,
        primaryUomQty: scheduled.primaryUomQty,
        ...this.lineAmounts(price, scheduled.uomQty, scheduled.primaryUomQty),
        priceSource: line.priceSource,
        currencyCode: po.currencyCode,
        sourceCurrencyCode: null,
        sourceUnitPrice: null,
        sourceContentUnitPrice: null,
        ...this.schemeColumns(line.scheme, scheduled.uomQty, scheduled.primaryUomQty),
      });
      await this.scheduleLinesService.addForAllocations(created.id, line.scheduleLines);
      lineByKey.set(key, created);
      touched.set(created.id, created);
    }
    for (const id of grownIds) touched.set(id, await this.syncFromScheduleLines(id));
    this.logger.log(`Added or merged ${lines.length} ordered lines on PO ${po.poNumber}`);
    return [...touched.values()];
  }

  // Updates a line's item, quantity, price, scheme, confirmation, invoicing, expected delivery or tax date, pricing it again in the PO currency
  // and taking the supplier's code and name for a new item;
  // a line's only schedule line follows its delivery date and quantity, and a line ordering purchases' allocations keeps
  // the quantity they schedule
  async updateItem(
    po: PurchaseOrderLinesContext,
    dto: UpdatePurchaseOrderItemDto & { contentPrice: LineContentPrice | null },
    line: ChangedPurchaseOrderLine,
  ): Promise<SuccessResponseDto> {
    this.assertLinesEditable(po);
    this.assertSingleTaxDateChange(dto);
    const item = await this.findDetailOnPurchaseOrderOrThrow(po.id, dto.itemId);
    if (dto.expectedDeliveryDate !== undefined) {
      this.assertDeliveryNotBeforeOrder(po, dto.expectedDeliveryDate);
    }
    const isTaxDateChanged = dto.taxDate !== undefined || dto.followPoTaxDate === true;
    if (isTaxDateChanged) this.assertTaxDateUnlocked(item);
    const inventoryItemId = dto.inventoryItemId ?? item.inventoryItemId;
    if (inventoryItemId !== item.inventoryItemId) {
      await this.assertNotOnGoodsReceipt(item.id, 'Cannot Change Item');
    }
    if (line.mrpId !== item.mrpId) await this.assertNotOnGoodsReceipt(item.id, 'Cannot Change MRP');
    const controls = this.chosenControls(po, item, dto);
    if (controls.invoicing !== item.invoicing) await this.assertNotOnGoodsReceipt(item.id, 'Cannot Change Invoicing');

    const uomQty = dto.uomQty ?? item.uomQty;
    const quotedCurrency = dto.unitPrice?.currency ?? item.sourceCurrencyCode ?? po.currencyCode;
    const quotedPrice = dto.unitPrice
      ? majorToMinor(dto.unitPrice.value, quotedCurrency as CurrencyCode, 'unitPrice')
      : (item.sourceUnitPrice ?? item.unitPrice);
    const isQuotedInPoCurrency = quotedCurrency === po.currencyCode;
    // A price kept as it is stays for the content, unless the line now orders another item
    const keptContent = inventoryItemId === item.inventoryItemId ? quotedContentPriceOf(item) : null;
    const quoted: LinePrice = {
      unitPrice: quotedPrice,
      contentPrice: dto.unitPrice ? dto.contentPrice : keptContent,
    };
    const price = isQuotedInPoCurrency
      ? quoted
      : this.convertPrice(
          quoted,
          quotedCurrency,
          po.currencyCode,
          uomQty,
          line.primaryUomQty,
          this.conversionRateOrThrow(po, quotedCurrency, line.supplierCurrencies),
        );
    const key: PurchaseOrderLineKey = {
      inventoryItemId,
      uomId: item.uomId,
      mrpId: line.mrpId,
      unitPrice: price.unitPrice,
      contentUnitPrice: contentUnitPriceOf(price),
      schemeBuyQty: line.scheme.buyQty,
      schemeFreeQty: line.scheme.freeQty,
    };
    if (this.lineKey(key) !== this.lineKey(item)) await this.assertNotOnPurchaseOrder(po.id, key, item.id);
    const expectedDeliveryDate = dto.expectedDeliveryDate ?? item.expectedDeliveryDate;
    const scheduleLines = await this.scheduleLinesService.findByLineIds([item.id]);
    this.assertScheduleFollowsLine(scheduleLines, {
      isQtyChange: !new Decimal(uomQty).eq(item.uomQty) || !new Decimal(line.primaryUomQty).eq(item.primaryUomQty),
      isDateChange: expectedDeliveryDate !== item.expectedDeliveryDate,
    });

    const supplierItem =
      inventoryItemId !== item.inventoryItemId
        ? await this.repository.findSupplierItemCopy(po.id, inventoryItemId, item.uomId)
        : {};
    await this.repository.update(item.id, {
      inventoryItemId,
      ...supplierItem,
      ...controls,
      expectedDeliveryDate,
      mrpId: line.mrpId,
      taxDate: dto.followPoTaxDate ? po.taxDate : (dto.taxDate ?? item.taxDate),
      isTaxDateOverridden: isTaxDateChanged ? !dto.followPoTaxDate : item.isTaxDateOverridden,
      uomQty,
      primaryUomQty: line.primaryUomQty,
      ...this.lineAmounts(price, uomQty, line.primaryUomQty),
      isEstimatedPrice: dto.isEstimatedPrice ?? item.isEstimatedPrice,
      // A price changed here is one entered by hand
      priceSource:
        price.unitPrice === item.unitPrice && contentUnitPriceOf(price) === item.contentUnitPrice
          ? item.priceSource
          : LinePriceSourceValues.MANUAL,
      sourceCurrencyCode: isQuotedInPoCurrency ? null : quotedCurrency,
      sourceUnitPrice: isQuotedInPoCurrency ? null : quotedPrice,
      sourceContentUnitPrice: isQuotedInPoCurrency ? null : contentUnitPriceOf(quoted),
      ...this.schemeColumns(line.scheme, uomQty, line.primaryUomQty),
    });
    if (scheduleLines.length === 1) {
      await this.scheduleLinesService.updateToMatchLine(scheduleLines[0].id, {
        deliveryDate: expectedDeliveryDate,
        uomQty,
        primaryUomQty: line.primaryUomQty,
      });
    }
    this.logger.log(`Updated item ${item.id} on PO ${po.poNumber}`);
    return { success: true, message: `Line item updated for purchase order "${po.poNumber}".` };
  }

  // Moves every line that follows the PO's tax date to its new one, unless a receipt or an invoice locks one of them
  async followPoTaxDate(purchaseOrderId: string, taxDate: string): Promise<number> {
    await this.assertFollowersUnlocked(purchaseOrderId);
    return this.repository.setFollowersTaxDate(purchaseOrderId, taxDate);
  }

  // Converts every line quoted in `currencyCode` again at its new rate; the caller stores the rate and syncs the total
  async repriceSourceCurrency(
    po: PurchaseOrderLinesContext,
    currencyCode: string,
    rate: ExchangeRatio,
  ): Promise<number> {
    this.assertLinesEditable(po);
    const lines = await this.repository.findByPurchaseOrderId(po.id);
    const quotedInCurrency = lines.filter(
      (line): line is PurchaseOrderItemRow & { sourceUnitPrice: bigint } =>
        line.sourceCurrencyCode === currencyCode && line.sourceUnitPrice !== null,
    );

    for (const line of quotedInCurrency) {
      const price = this.convertPrice(
        { unitPrice: line.sourceUnitPrice, contentPrice: quotedContentPriceOf(line) },
        currencyCode,
        po.currencyCode,
        line.uomQty,
        line.primaryUomQty,
        rate,
      );
      await this.repository.update(line.id, this.lineAmounts(price, line.uomQty, line.primaryUomQty));
    }
    return quotedInCurrency.length;
  }

  // Prices a PO's lines to one of our sites at the given price per stock unit, each flagged an estimate until its billing
  // prices it, in the caller's transaction
  setEstimatedPrices(
    lines: Pick<PurchaseOrderItem, 'id' | 'uomQty' | 'primaryUomQty'>[],
    stockUnitPrices: Map<string, bigint>,
  ): Promise<void> {
    return this.setStockUnitPrices(lines, stockUnitPrices, true);
  }

  // Prices a PO's lines to one of our sites at what the supplying company's catalog charges per stock unit, which is
  // what its billing will charge, and keeps the steps of the pricing scheme that priced each, in the caller's
  // transaction
  async setCatalogPrices(
    lines: Pick<PurchaseOrderItem, 'id' | 'uomQty' | 'primaryUomQty'>[],
    sales: Map<string, CatalogLinePrice>,
  ): Promise<void> {
    for (const line of lines) {
      const sale = sales.get(line.id);
      if (!sale) continue;
      await this.repository.update(line.id, {
        ...this.stockUnitAmounts(line, sale.stockUnitPrice),
        isEstimatedPrice: false,
        priceSteps: sale.priceSteps,
        priceSource: LinePriceSourceValues.CATALOG,
      });
    }
  }

  // Forgets the catalog steps on a PO's lines once the catalog no longer prices them, in the caller's transaction
  clearCatalogPrices(purchaseOrderId: string): Promise<void> {
    return this.repository.clearPriceSteps(purchaseOrderId);
  }

  // Prices a PO's lines to one of our sites at what their latest billing charged per stock unit, no longer an estimate,
  // in the caller's transaction
  setBilledPrices(
    lines: Pick<PurchaseOrderItem, 'id' | 'uomQty' | 'primaryUomQty'>[],
    stockUnitPrices: Map<string, bigint>,
  ): Promise<void> {
    return this.setStockUnitPrices(lines, stockUnitPrices, false);
  }

  // Moves the received and rejected counters of the lines a posted receipt counted, in the caller's transaction
  async applyReceipt(moves: PurchaseOrderItemReceiptMove[], direction: CounterDirection): Promise<void> {
    const sign = direction === 'apply' ? 1 : -1;
    for (const move of moves) {
      await this.repository.addToCounters(move.purchaseOrderItemId, {
        receivedPrimaryQty: new Decimal(move.acceptedPrimaryQty).times(sign).toNumber(),
        rejectedPrimaryQty: new Decimal(move.rejectedPrimaryQty).times(sign).toNumber(),
      });
    }
  }

  // Completes the delivery of each line a posted receipt counted, or expects more of it, as the receipt says or by the
  // line's short delivery tolerance, in the caller's transaction once the receipt's counters moved
  async completeDeliveries(
    receipts: { purchaseOrderItemId: string; deliveryCompletion: ReceiptDeliveryCompletion }[],
  ): Promise<void> {
    const lines = _.keyBy(await this.repository.findRowsByIds(_.map(receipts, 'purchaseOrderItemId')), 'id');
    for (const { purchaseOrderItemId, deliveryCompletion } of receipts) {
      const line = lines[purchaseOrderItemId];
      const deliveryCompleted = completesDelivery(
        deliveryCompletion,
        PurchaseOrderItemsDomainService.deliveredOf(line),
        line.underDeliveryTolerancePct,
      );
      const isKept = deliveryCompletion === ReceiptDeliveryCompletionValues.AUTOMATIC && line.deliveryCompleted;
      if (isKept || deliveryCompleted === line.deliveryCompleted) continue;
      await this.repository.update(line.id, { deliveryCompleted });
      this.logger.log(`Line ${line.id} delivery ${deliveryCompleted ? 'completed' : 'expects more'}`);
    }
  }

  // Changes how a line is delivered and invoiced while its order is live: how far its delivery may stray, whether more
  // of it or more invoices of it are expected, and what its invoice is matched to. An order to one of our own sites
  // follows what that site ships
  async setControls(
    po: Pick<PurchaseOrder, 'id' | 'poNumber' | 'status' | 'supplyingSiteId'>,
    { itemId, id: _id, ...controls }: SetPurchaseOrderItemControlsDto,
  ): Promise<SuccessResponseDto> {
    const line = await this.findOnPurchaseOrderOrThrow(po.id, itemId);
    if (po.supplyingSiteId !== null) {
      throw new BadRequestException({
        label: 'One of Our Own Sites',
        detail: `"${po.poNumber}" is to one of our sites: what it ships is what arrives, so its lines keep no delivery or invoice controls.`,
      });
    }
    if (po.status === PurchaseOrderStatusValues.CANCELLED) {
      throw new ConflictException({ label: 'Order Cancelled', detail: `"${po.poNumber}" is cancelled.` });
    }
    const isSent = PurchaseOrderItemsDomainService.SENT_STATUSES.includes(po.status);
    if (!isSent && (controls.deliveryCompleted || controls.finalInvoice)) {
      throw new ConflictException({
        label: 'Order Not Sent',
        detail: `"${po.poNumber}" is not sent yet, so its delivery and invoices can't be completed.`,
      });
    }
    await this.repository.update(line.id, {
      ...controls,
      ...(controls.unlimitedOverDelivery ? { overDeliveryTolerancePct: 0 } : {}),
    });
    this.logger.log(`Changed the delivery and invoice controls of line ${line.id} on PO ${po.poNumber}`);
    return { success: true, message: `Delivery and invoice controls updated on "${po.poNumber}".` };
  }

  // Completes the delivery of every line of a PO, in the caller's transaction; returns how many still expected goods
  async completeAllDeliveries(purchaseOrderId: string): Promise<number> {
    const lines = await this.repository.findByPurchaseOrderId(purchaseOrderId);
    const open = lines.filter((line) => !line.deliveryCompleted);
    for (const line of open) await this.repository.update(line.id, { deliveryCompleted: true });
    return open.length;
  }

  // Moves the returned counter of lines whose received stock went back to the supplier — or was lost on its way at the
  // supplier's cost — in the caller's transaction; a completed line left short of what completes it expects more again
  async applyReturn(
    moves: { purchaseOrderItemId: string; returnedPrimaryQty: number }[],
    direction: CounterDirection,
  ): Promise<void> {
    const sign = direction === 'apply' ? 1 : -1;
    for (const move of moves) {
      await this.repository.addToCounters(move.purchaseOrderItemId, {
        returnedPrimaryQty: new Decimal(move.returnedPrimaryQty).times(sign).toNumber(),
      });
    }
    if (direction === 'reverse') return;
    for (const line of await this.repository.findRowsByIds(_.uniq(_.map(moves, 'purchaseOrderItemId')))) {
      const delivered = PurchaseOrderItemsDomainService.deliveredOf(line);
      if (!line.deliveryCompleted || reachesDue(delivered, line.underDeliveryTolerancePct)) continue;
      await this.repository.update(line.id, { deliveryCompleted: false });
    }
  }

  // What a line has due and has accepted and kept, in primary units
  private static deliveredOf(
    line: Pick<
      PurchaseOrderItem,
      'primaryUomQty' | 'freePrimaryQty' | 'cancelledPrimaryQty' | 'receivedPrimaryQty' | 'returnedPrimaryQty'
    >,
  ): DeliveredQuantity {
    return {
      due: new Decimal(line.primaryUomQty).plus(line.freePrimaryQty).minus(line.cancelledPrimaryQty),
      accepted: new Decimal(line.receivedPrimaryQty).minus(line.returnedPrimaryQty),
    };
  }

  // Moves the invoiced counter (invoiced plus free) of the lines a posted invoice invoices, in the caller's transaction
  async applyInvoicing(moves: PurchaseOrderItemInvoicingMove[], direction: CounterDirection): Promise<void> {
    const sign = direction === 'apply' ? 1 : -1;
    for (const move of moves) {
      await this.repository.addToCounters(move.purchaseOrderItemId, {
        invoicedPrimaryQty: new Decimal(move.invoicedPrimaryQty).times(sign).toNumber(),
      });
    }
  }

  // Cancels what each line of a PO marked delivery completed still had to receive, and what each of its schedule lines
  // still had open, in the caller's transaction; the line's cancel is its schedule lines' cancels plus its free goods
  // not received
  async cancelRemaining(purchaseOrderId: string): Promise<number> {
    const lines = await this.repository.findByPurchaseOrderId(purchaseOrderId);
    let cancelledLines = 0;
    for (const line of lines) {
      const remaining = new Decimal(line.primaryUomQty)
        .plus(line.freePrimaryQty)
        .minus(line.cancelledPrimaryQty)
        .minus(line.receivedPrimaryQty);
      if (remaining.lte(0)) continue;
      await this.repository.addToCounters(line.id, { cancelledPrimaryQty: remaining.toNumber() });
      cancelledLines += 1;
    }
    await this.scheduleLinesService.cancelOpen(lines);
    return cancelledLines;
  }

  // Derives a line from its schedule lines: its quantity is theirs summed, it is expected on the earliest of their dates,
  // its amounts and free goods follow, and its cancel is theirs plus the free goods it had cancelled (at most its new free
  // quantity); returns the line unchanged when it has no schedule lines
  async syncFromScheduleLines(purchaseOrderItemId: string): Promise<PurchaseOrderItem> {
    const line = await this.repository.findById(purchaseOrderItemId);
    if (!line) throw new NotFoundException('Purchase order line item not found.');
    const scheduleLines = await this.scheduleLinesService.findByLineIds([line.id]);
    if (scheduleLines.length === 0) return line;
    const scheduled = this.scheduledTotals(scheduleLines);
    const scheme = this.schemeColumns(
      { buyQty: line.schemeBuyQty, freeQty: line.schemeFreeQty, hasScheme: line.hasScheme },
      scheduled.uomQty,
      scheduled.primaryUomQty,
    );
    const scheduledCancel = scheduleLines.reduce(
      (total, scheduleLine) => total.plus(scheduleLine.cancelledPrimaryQty),
      new Decimal(0),
    );
    const cancelledFree = Decimal.min(
      Decimal.max(new Decimal(line.cancelledPrimaryQty).minus(scheduledCancel), 0),
      scheme.freePrimaryQty,
    );
    return this.repository.update(line.id, {
      expectedDeliveryDate: scheduled.deliveryDate,
      uomQty: scheduled.uomQty,
      primaryUomQty: scheduled.primaryUomQty,
      ...this.lineAmounts(
        { unitPrice: line.unitPrice, contentPrice: contentPriceOf(line) },
        scheduled.uomQty,
        scheduled.primaryUomQty,
      ),
      ...scheme,
      cancelledPrimaryQty: scheduledCancel.plus(cancelledFree).toNumber(),
    });
  }

  // Removes from a PO those of the given lines no schedule line is left on, in the caller's transaction; returns how
  // many it removed
  async removeUnscheduledLines(po: Pick<PurchaseOrder, 'poNumber'>, lineIds: string[]): Promise<number> {
    const removed = await this.repository.deleteUnscheduled(_.uniq(lineIds));
    if (removed.length > 0) this.logger.log(`Removed ${removed.length} lines left unscheduled from PO ${po.poNumber}`);
    return removed.length;
  }

  // Returns one page of a PO's lines, each with what turns its item into its display unit
  async findForTable(
    purchaseOrderId: string,
    state: TableState,
  ): Promise<{ result: PurchaseOrderItemWithRatiosDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PurchaseOrderItemsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable(purchaseOrderId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, PurchaseOrderItemsDomainService.FIELD_MAP),
        FilterProcessor.buildSearch(state.search, PurchaseOrderItemsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(inventoryItems.name)],
      limit,
      offset,
    });
    return {
      result: result.map((row) => ({ ...PurchaseOrderItemDto.from(row), displayUnitRatios: row.displayUnitRatios })),
      count,
    };
  }

  // Returns the lines of one PO as select options
  findForSelectByPurchaseOrder(purchaseOrderId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelectByPurchaseOrder(purchaseOrderId, selectPageOptions(query));
  }

  // Returns every line of a PO
  async findByPurchaseOrderId(purchaseOrderId: string): Promise<PurchaseOrderItemDto[]> {
    const rows = await this.repository.findByPurchaseOrderId(purchaseOrderId);
    return rows.map(PurchaseOrderItemDto.from);
  }

  // Returns the inventory items ordered on a PO
  findInventoryItemIds(purchaseOrderId: string): Promise<string[]> {
    return this.repository.findInventoryItemIds(purchaseOrderId);
  }

  // Returns the controls a new line of the PO starts with: its supplier's, with the delivery tolerances kept for the
  // supplier's item over them, the site's own first; goods received with no order have nothing to confirm
  async findDefaultControls(
    po: ControlledPurchaseOrder,
    item?: { inventoryItemId: string; uomId: string },
  ): Promise<PurchaseLineControls> {
    const supplierControls = await this.repository.findSupplierControls(po.id);
    if (!supplierControls) {
      throw new ConflictException({
        label: 'Supplier Not Enrolled',
        detail: `The supplier of "${po.poNumber}" is no longer enrolled in its purchasing organization, so no lines can be added.`,
      });
    }
    const tolerances = item ? await this.repository.findItemTolerances(po.id, item.inventoryItemId, item.uomId) : [];
    const under = tolerances.find((kept) => kept.underDeliveryTolerancePct !== null);
    const over = tolerances.find((kept) => kept.unlimitedOverDelivery || kept.overDeliveryTolerancePct !== null);
    const controls: PurchaseLineControls = {
      ...supplierControls,
      ...(under ? { underDeliveryTolerancePct: Number(under.underDeliveryTolerancePct) } : {}),
      ...(over
        ? {
            overDeliveryTolerancePct: Number(over.overDeliveryTolerancePct),
            unlimitedOverDelivery: over.unlimitedOverDelivery,
          }
        : {}),
    };
    if (!receivedDirectly({ ordering: po.ordering, fromOwnSite: po.supplyingSiteId !== null })) return controls;
    return { ...controls, confirmation: PurchaseConfirmationValues.NONE };
  }

  // Returns every line of the given POs with its item, units and counters
  findRowsByPurchaseOrderIds(purchaseOrderIds: string[]): Promise<PurchaseOrderItemRow[]> {
    return this.repository.findByPurchaseOrderIds(purchaseOrderIds);
  }

  // Returns the given lines with their item, units and counters
  findRowsByIds(ids: string[]): Promise<PurchaseOrderItemRow[]> {
    return this.repository.findRowsByIds(_.uniq(ids));
  }

  // Loads a line of the given PO, throwing when it is not on it
  async findOnPurchaseOrderOrThrow(purchaseOrderId: string, itemId: string): Promise<PurchaseOrderItem> {
    const item = await this.repository.findOnPurchaseOrder(purchaseOrderId, itemId);
    if (!item) throw new NotFoundException('Purchase order line item not found.');
    return item;
  }

  // Removes a line that no goods receipt counts goods against
  async removeItem(po: PurchaseOrderLinesContext, itemId: string): Promise<SuccessResponseDto> {
    this.assertLinesEditable(po);
    const item = await this.findOnPurchaseOrderOrThrow(po.id, itemId);
    await this.assertNotOnGoodsReceipt(item.id, 'Cannot Remove Item');

    await this.repository.delete(item.id);
    this.logger.log(`Removed item ${item.id} from PO ${po.poNumber}`);
    return { success: true, message: `Line item removed from purchase order "${po.poNumber}".` };
  }

  // Returns a line's confirmation and invoicing with those chosen for it, refusing any on an order to one of our own
  // sites, which follows neither, and a confirmation of goods received with no order
  private chosenControls(
    po: ControlledPurchaseOrder,
    current: PurchaseLineControls,
    { confirmation, invoicing }: Partial<PurchaseLineControls>,
  ): PurchaseLineControls {
    const given = Object.entries({ confirmation, invoicing }).filter(([, value]) => value !== undefined);
    if (po.supplyingSiteId !== null && given.length > 0) {
      throw new BadRequestException({
        label: 'One of Our Own Sites',
        detail: `"${po.poNumber}" is to one of our sites: its stock is ordered, shipped and received, with nothing to confirm or invoice here.`,
        errors: given.map(([field]) => ({ field, message: 'Leave out for one of our own sites' })),
      });
    }
    const controls: PurchaseLineControls = {
      invoiceMatching: current.invoiceMatching,
      underDeliveryTolerancePct: current.underDeliveryTolerancePct,
      overDeliveryTolerancePct: current.overDeliveryTolerancePct,
      unlimitedOverDelivery: current.unlimitedOverDelivery,
      confirmation: confirmation ?? current.confirmation,
      invoicing: invoicing ?? current.invoicing,
    };
    const errors = purchaseControlsErrors({ ...controls, ordering: po.ordering });
    if (errors.length === 0) return controls;
    throw new BadRequestException({
      label: 'Nothing to Confirm',
      detail: `The goods of "${po.poNumber}" arrive with no order, so there is nothing to confirm or announce.`,
      errors,
    });
  }

  // Returns an ordered line's unit price in minor units of the PO currency, rejecting a price quoted in another one
  private orderedUnitPrice(po: PricedPurchaseOrder, unitPrice: bigint | CurrencyAmountDto): bigint {
    if (typeof unitPrice === 'bigint') return unitPrice;
    if (unitPrice.currency !== po.currencyCode) {
      throw new ValidationException({
        label: 'Wrong Currency',
        detail: `The order is in ${po.currencyCode}; price its lines in ${po.currencyCode}.`,
        errors: [{ field: 'unitPrice', message: `Must be in ${po.currencyCode}` }],
      });
    }
    return majorToMinor(unitPrice.value, unitPrice.currency, 'unitPrice');
  }

  // Prices each line given a price per stock unit at it, in its own unit, flagged an estimate or not
  private async setStockUnitPrices(
    lines: Pick<PurchaseOrderItem, 'id' | 'uomQty' | 'primaryUomQty'>[],
    stockUnitPrices: Map<string, bigint>,
    isEstimatedPrice: boolean,
  ): Promise<void> {
    for (const line of lines) {
      const stockUnitPrice = stockUnitPrices.get(line.id);
      if (stockUnitPrice === undefined) continue;
      await this.repository.update(line.id, { ...this.stockUnitAmounts(line, stockUnitPrice), isEstimatedPrice });
    }
  }

  // A line's amounts at a price per stock unit, in its own unit
  private stockUnitAmounts(
    line: Pick<PurchaseOrderItem, 'uomQty' | 'primaryUomQty'>,
    stockUnitPrice: bigint,
  ): LineAmounts & Pick<PurchaseOrderItem, 'sourceContentUnitPrice'> {
    const unitPrice = BigInt(
      new Decimal(stockUnitPrice.toString())
        .times(line.primaryUomQty)
        .dividedBy(line.uomQty)
        .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        .toFixed(0),
    );
    return {
      ...this.lineAmounts({ unitPrice, contentPrice: null }, line.uomQty, line.primaryUomQty),
      sourceContentUnitPrice: null,
    };
  }

  // Prices a line in the PO currency: its total and its price per primary unit. One priced by content costs what its
  // quantity usually holds, so its total never comes from the rounded price of a unit
  private lineAmounts({ unitPrice, contentPrice }: LinePrice, uomQty: number, primaryUomQty: number): LineAmounts {
    const totalPrice = contentPrice
      ? amountAtContent(contentPrice.unitPrice, primaryUomQty, contentPrice)
      : BigInt(new Decimal(unitPrice.toString()).times(uomQty).toFixed(0));
    return {
      unitPrice,
      totalPrice,
      primaryUomUnitPrice: BigInt(new Decimal(totalPrice.toString()).dividedBy(primaryUomQty).toFixed(0)),
      contentUomId: contentPrice ? contentPrice.uomId : null,
      contentUnitPrice: contentPrice ? contentPrice.unitPrice : null,
      contentUomQty: contentPrice ? new Decimal(contentPrice.uomQty).toNumber() : null,
      contentPrimaryUomQty: contentPrice ? new Decimal(contentPrice.primaryUomQty).toNumber() : null,
    };
  }

  // Converts a price quoted in another currency; one for the content is converted for the content, and gives the price of
  // a unit from it
  private convertPrice(
    quoted: LinePrice,
    fromCurrency: string,
    toCurrency: string,
    uomQty: number,
    primaryUomQty: number,
    rate: ExchangeRatio,
  ): LinePrice {
    if (!quoted.contentPrice) {
      return { unitPrice: convertMinorAt(quoted.unitPrice, fromCurrency, toCurrency, rate), contentPrice: null };
    }
    const contentPrice = {
      ...quoted.contentPrice,
      unitPrice: convertMinorAt(quoted.contentPrice.unitPrice, fromCurrency, toCurrency, rate),
    };
    const perUnit = new Decimal(primaryUomQty).dividedBy(uomQty);
    return { unitPrice: amountAtContent(contentPrice.unitPrice, perUnit, contentPrice), contentPrice };
  }

  // Returns a line's scheme columns with the free primary quantity the scheme earns on its units
  private schemeColumns(
    scheme: FreeGoodsScheme,
    uomQty: number,
    primaryUomQty: number,
  ): Pick<PurchaseOrderItem, 'schemeBuyQty' | 'schemeFreeQty' | 'hasScheme' | 'freePrimaryQty'> {
    return {
      schemeBuyQty: scheme.buyQty,
      schemeFreeQty: scheme.freeQty,
      hasScheme: scheme.hasScheme,
      freePrimaryQty: new Decimal(computeFreeQty(uomQty, scheme.buyQty, scheme.freeQty, scheme.hasScheme))
        .times(primaryUomQty)
        .dividedBy(uomQty)
        .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
        .toNumber(),
    };
  }

  // Loads a line of the given PO with its delivery numbers and tax date lock, throwing when it is not on it
  private async findDetailOnPurchaseOrderOrThrow(
    purchaseOrderId: string,
    itemId: string,
  ): Promise<PurchaseOrderItemRow> {
    const item = await this.repository.findDetailOnPurchaseOrder(purchaseOrderId, itemId);
    if (!item) throw new NotFoundException('Purchase order line item not found.');
    return item;
  }

  // Rejects a line change once the PO is past confirmation or one of its receipts is posted
  private assertLinesEditable(po: LinedPurchaseOrder): void {
    const isEditableStatus = PurchaseOrderItemsDomainService.EDITABLE_STATUSES.includes(po.status);
    if (isEditableStatus && !po.hasPostedGoodsReceipt) return;
    throw new BadRequestException({
      label: 'Cannot Edit Line Items',
      detail: `"${po.poNumber}" is ${po.status} or has a posted goods receipt, so its line items are locked.`,
    });
  }

  // Rejects a line expected before the PO's order date
  private assertDeliveryNotBeforeOrder(po: Pick<PurchaseOrder, 'orderDate'>, expectedDeliveryDate: string): void {
    if (!isBefore(parseISO(expectedDeliveryDate), parseISO(po.orderDate))) return;
    throw new BadRequestException({
      label: 'Delivery Before Order Date',
      detail: `The order is dated ${po.orderDate}, so this line cannot be expected on ${expectedDeliveryDate}.`,
      errors: [{ field: 'expectedDeliveryDate', message: 'Before the order date' }],
    });
  }

  // Rejects a tax date change that both sets a date and asks the line to follow the PO
  private assertSingleTaxDateChange(change: LineTaxDateChange): void {
    if (change.taxDate === undefined || !change.followPoTaxDate) return;
    throw new BadRequestException({
      label: 'Conflicting Tax Date',
      detail: 'Either set a tax date for this line or let it follow the purchase order, not both.',
      errors: [{ field: 'taxDate', message: 'Conflicts with following the PO' }],
    });
  }

  // Rejects a tax date change on a line a posted goods receipt or a posted supplier invoice counts
  private assertTaxDateUnlocked(item: Pick<PurchaseOrderItemRow, 'isTaxDateLocked'>): void {
    if (!item.isTaxDateLocked) return;
    throw new BadRequestException({
      label: 'Tax Date Locked',
      detail: 'A posted goods receipt or a posted supplier invoice counts this line, so its tax date is locked.',
      errors: [{ field: 'taxDate', message: 'Locked' }],
    });
  }

  // Rejects moving a PO's tax date while a line that follows it is locked by a receipt or an invoice
  private async assertFollowersUnlocked(purchaseOrderId: string): Promise<void> {
    const hasLockedFollower = await this.repository.hasLockedFollower(purchaseOrderId);
    if (!hasLockedFollower) return;
    throw new BadRequestException({
      label: 'Cannot Change Tax Date',
      detail:
        'A line that follows the tax date is counted by a posted goods receipt or a posted supplier invoice, so the tax date is locked.',
      errors: [{ field: 'taxDate', message: 'Locked' }],
    });
  }

  // Rejects ordering an item in a unit and MRP, at a price and on a scheme another line of the PO already orders it on
  private async assertNotOnPurchaseOrder(
    purchaseOrderId: string,
    line: PurchaseOrderLineKey,
    excludeItemId?: string,
  ): Promise<void> {
    const isOrdered = await this.repository.isOrderedOnSameTerms(purchaseOrderId, line, excludeItemId);
    if (!isOrdered) return;
    throw new ConflictException({
      label: 'Already Ordered',
      detail:
        'This item is already on the purchase order in the same unit and MRP at the same price and scheme. Edit that line instead.',
      errors: [{ field: 'inventoryItemId', message: 'Already on this order' }],
    });
  }

  // Rejects a quantity change on a line that orders purchases' allocations, and a delivery date change on a line spread
  // over several schedule lines; both come from its schedule lines
  private assertScheduleFollowsLine(
    scheduleLines: PurchaseOrderScheduleLine[],
    change: { isQtyChange: boolean; isDateChange: boolean },
  ): void {
    const ordersAllocations = scheduleLines.some((scheduleLine) => scheduleLine.purchaseItemAllocationId !== null);
    if (change.isQtyChange && ordersAllocations) {
      throw new ConflictException({
        label: 'Quantity From Purchases',
        detail:
          'This line orders what purchases requested, so its quantity is the sum of their schedule lines and cannot be edited here.',
        errors: [{ field: 'uomQty', message: 'Set by its purchases' }],
      });
    }
    if (change.isDateChange && scheduleLines.length > 1) {
      throw new ConflictException({
        label: 'Several Delivery Dates',
        detail: 'This line is delivered over several schedule lines, so it is expected on the earliest of their dates.',
        errors: [{ field: 'expectedDeliveryDate', message: 'Set by its schedule lines' }],
      });
    }
  }

  // Returns the key a line merges on: its item, unit, MRP, unit price in the PO currency and scheme
  private lineKey(line: PurchaseOrderLineKey): string {
    const quantityKey = (qty: number | null) => (qty === null ? '' : new Decimal(qty).toString());
    return [
      line.inventoryItemId,
      line.uomId,
      line.mrpId ?? '',
      line.unitPrice.toString(),
      line.contentUnitPrice === null ? '' : line.contentUnitPrice.toString(),
      quantityKey(line.schemeBuyQty),
      quantityKey(line.schemeFreeQty),
    ].join('|');
  }

  // Sums schedule lines into a line's quantities, expected on the earliest of their delivery dates
  private scheduledTotals(
    scheduleLines: Pick<PurchaseOrderScheduleLine, 'deliveryDate' | 'uomQty' | 'primaryUomQty'>[],
  ): {
    deliveryDate: string;
    uomQty: number;
    primaryUomQty: number;
  } {
    const uomQty = scheduleLines.reduce((total, scheduleLine) => total.plus(scheduleLine.uomQty), new Decimal(0));
    const primaryUomQty = scheduleLines.reduce(
      (total, scheduleLine) => total.plus(scheduleLine.primaryUomQty),
      new Decimal(0),
    );
    const [earliest] = _.sortBy(scheduleLines.map((scheduleLine) => scheduleLine.deliveryDate));
    return { deliveryDate: earliest, uomQty: uomQty.toNumber(), primaryUomQty: primaryUomQty.toNumber() };
  }

  // Rejects removing a line, or changing its item, once a goods receipt (draft or posted) counts goods against it
  private async assertNotOnGoodsReceipt(itemId: string, label: string): Promise<void> {
    const isOnGoodsReceipt = await this.repository.isOnGoodsReceipt(itemId);
    if (!isOnGoodsReceipt) return;
    throw new BadRequestException({
      label,
      detail: 'A goods receipt counts goods against this line. Remove it from the receipt first.',
    });
  }

  // Returns the PO's stored rate into its currency for a price quoted in another of the supplier's currencies
  private conversionRateOrThrow(
    po: PricedPurchaseOrder,
    currencyCode: string,
    supplierCurrencies: string[],
  ): ExchangeRatio {
    if (!supplierCurrencies.includes(currencyCode)) {
      throw new ValidationException({
        label: 'Currency Not Accepted',
        detail: `The unit price must be in one of the supplier's currencies (${supplierCurrencies.join(', ')}).`,
        errors: [{ field: 'unitPrice', message: "Not one of the supplier's currencies" }],
      });
    }
    const rate = po.conversionRates[currencyCode];
    if (rate) return rate;
    throw new ValidationException({
      label: 'Conversion Rate Required',
      detail: `Enter what ${currencyCode} is worth in ${po.currencyCode} to price this line.`,
      errors: [{ field: 'conversionRate', message: `1 ${currencyCode} in ${po.currencyCode}` }],
    });
  }
}

function contentUnitPriceOf(price: LinePrice): bigint | null {
  return price.contentPrice ? price.contentPrice.unitPrice : null;
}

// What an order line charges for its item's content, with the usual content it was ordered at; null for a price of the
// goods themselves
export function contentPriceOf(line: PurchaseOrderItem): LineContentPrice | null {
  const { contentUomId, contentUnitPrice, contentUomQty, contentPrimaryUomQty } = line;
  if (contentUomId === null || contentUnitPrice === null || contentUomQty === null || contentPrimaryUomQty === null) {
    return null;
  }
  return {
    uomId: contentUomId,
    unitPrice: contentUnitPrice,
    uomQty: contentUomQty,
    primaryUomQty: contentPrimaryUomQty,
  };
}

// The same in the currency the supplier quoted the line in
function quotedContentPriceOf(line: PurchaseOrderItem): LineContentPrice | null {
  const contentPrice = contentPriceOf(line);
  if (!contentPrice || line.sourceContentUnitPrice === null) return contentPrice;
  return { ...contentPrice, unitPrice: line.sourceContentUnitPrice };
}
