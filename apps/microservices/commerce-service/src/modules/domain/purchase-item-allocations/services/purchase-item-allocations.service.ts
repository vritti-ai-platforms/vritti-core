import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { formatISO, parseISO, subDays } from 'date-fns';
import {
  type ContentPrice,
  type ContentPriceColumns,
  computeFreeQty,
  type LinePriceSource,
  LinePriceSourceValues,
  NO_CONTENT_PRICE,
  PurchaseApprovalStatusValues,
  type PurchaseItem,
  type PurchaseItemAllocation,
  PurchaseStatusValues,
  type PurchaseWay,
  paidQtyToCover,
  purchaseItemAllocations,
  roundUpToMultiple,
} from '@/db/schema';
import { PurchaseAllocationDto } from '../dto/entity/purchase-allocation.dto';
import type { CreatePurchaseAllocationDto } from '../dto/request/create-purchase-allocation.dto';
import type { UpdatePurchaseAllocationDto } from '../dto/request/update-purchase-allocation.dto';
import {
  type AllocationPurchase,
  type OrderingAllocationFilter,
  type OrderingAllocationRow,
  type PurchaseAllocationRow,
  PurchaseItemAllocationsDomainRepository,
} from '../repositories/purchase-item-allocations.repository';

type EditablePurchase = Pick<AllocationPurchase, 'status' | 'approvalStatus' | 'receivingClosedAt'>;

type ReleasableAllocation = Pick<PurchaseItemAllocation, 'releasedAt'>;

export interface AllocationContext {
  purchase: AllocationPurchase;
  item: Pick<PurchaseItem, 'id'>;
  supplierId: string;
  allowsUnpriced: boolean;
  supplierCurrencies: string[];
}

export interface QuotedAllocation {
  context: AllocationContext;
  terms: QuotedAllocationTerms;
  quantity: AllocationQuantity;
  orderDate: string | null;
}

export interface AllocationQuantity {
  uomQty: number;
  primaryUomQty: number;
}

export interface AllocationNeed {
  inventoryItemName: string;
  primaryQty: number;
  primaryUomSymbol: string;
  unitPrimaryQty: number;
  uomSymbol: string;
  // The most decimals a quantity in the unit may have
  uomDecimals: number;
  // The step the supplier sells the unit in; null for any quantity
  orderMultiple: number | null;
}

export interface QuotedAllocationTerms extends ContentPriceColumns {
  id: string;
  purchaseItemId: string | null;
  uomId: string;
  currencyCode: string;
  unitPrice: bigint;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface PreferredAllocation extends ContentPriceColumns {
  context: AllocationContext;
  uomId: string;
  quantity: AllocationQuantity;
  currencyCode: string;
  unitPrice: bigint | null;
  // Where the price came from; null when the line is unpriced
  priceSource: ListPriceSource | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  orderDate: string | null;
}

// Where a list price comes from: the supplier's price in force, or what the site last ordered the item at
export type ListPriceSource = typeof LinePriceSourceValues.PRICE_LIST | typeof LinePriceSourceValues.LAST_ORDER;

export interface ListPrice extends ContentPriceColumns {
  currencyCode: string;
  unitPrice: bigint;
  priceSource: ListPriceSource;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface AllocationPricing extends ContentPriceColumns {
  currencyCode: string;
  unitPrice: bigint | null;
  // Where the price came from; null when the list has none in force
  priceSource: ListPriceSource | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface OrderDateMove {
  allocation: PurchaseItemAllocation;
  orderDate: string | null;
  repriced: AllocationPricing | null;
}

export interface PurchaseSupplierSourcedTotal {
  sourcedTotal: CurrencyAmountDto;
  hasUnpricedAllocations: boolean;
}

type PricedAllocation = Pick<PurchaseItemAllocation, 'currencyCode' | 'unitPrice' | 'uomQty'>;

export type AllocationScheme = Pick<PurchaseItemAllocation, 'schemeBuyQty' | 'schemeFreeQty' | 'hasScheme'>;

@Injectable()
export class PurchaseItemAllocationsDomainService {
  private readonly logger = new Logger(PurchaseItemAllocationsDomainService.name);

  constructor(private readonly repository: PurchaseItemAllocationsDomainRepository) {}

  // Allocates part of an unreleased purchase item to a supplier on an order date, no more than the item still needs save
  // rounding up to a whole unit, at the entered price (priced by hand) or else at the supplier's list price on that day
  // with its scheme unless one is entered; the price may be missing only for a supplier its invoice prices, and is
  // otherwise in one of the supplier's currencies
  async create(
    context: AllocationContext,
    dto: CreatePurchaseAllocationDto & { contentPrice: ContentPrice | null },
    quantity: AllocationQuantity,
    need: AllocationNeed,
    placement: { defaultCurrencyCode: string; orderDate: string | null; listPrice: ListPrice | null },
  ): Promise<PurchaseItemAllocation> {
    this.assertEditable(context);
    await this.assertNotAllocated(context, 'purchaseItemId');
    const isManualPrice = dto.unitPrice !== undefined;
    const listPrice = isManualPrice ? null : placement.listPrice;
    const isSchemeEntered = dto.schemeBuyQty !== undefined || dto.schemeFreeQty !== undefined;
    const scheme = isSchemeEntered
      ? this.schemeOf(dto.schemeBuyQty ?? null, dto.schemeFreeQty ?? null)
      : this.schemeOf(listPrice?.schemeBuyQty ?? null, listPrice?.schemeFreeQty ?? null);
    await this.assertWithinNeed(context, need, quantity, scheme);
    const currencyCode = dto.unitPrice?.currency ?? listPrice?.currencyCode ?? placement.defaultCurrencyCode;
    this.assertTradesIn(context, currencyCode);
    const unitPrice = dto.unitPrice
      ? majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice')
      : (listPrice?.unitPrice ?? null);
    this.assertPriced(context, unitPrice);

    const allocation = await this.repository.create({
      purchaseItemId: context.item.id,
      supplierId: context.supplierId,
      uomId: dto.uomId,
      ...quantity,
      currencyCode,
      unitPrice,
      ...(listPrice ? contentColumnsOf(listPrice) : enteredContentColumns(dto.contentPrice)),
      isManualPrice,
      priceSource: this.priceSourceOf(unitPrice, isManualPrice ? LinePriceSourceValues.MANUAL : listPrice?.priceSource),
      ...scheme,
      freePrimaryQty: this.freePrimaryQty(quantity, scheme),
      orderDate: placement.orderDate,
    });
    this.logger.log(
      `Allocated item ${context.item.id} to supplier ${context.supplierId} on ${context.purchase.purchaseNumber}`,
    );
    return allocation;
  }

  // Allocates purchase items from quotation lines at the lines' unit, price and scheme on each line's order date in one
  // insert, rejecting an item already allocated to the line's supplier
  async createFromQuotation(lines: QuotedAllocation[]): Promise<void> {
    for (const line of lines) this.assertEditable(line.context);
    const existing = await this.repository.findForItemsAndSuppliers(
      lines.map((line) => line.context.item.id),
      lines.map((line) => line.context.supplierId),
    );
    const taken = new Set(existing.map((allocation) => `${allocation.purchaseItemId}:${allocation.supplierId}`));
    if (lines.some((line) => taken.has(`${line.context.item.id}:${line.context.supplierId}`))) {
      throw new ConflictException({
        label: 'Already Allocated',
        detail: 'An item is already allocated to the supplier. Edit that allocation instead.',
        errors: [{ field: 'supplierQuotationItemIds', message: 'Already allocated to this supplier' }],
      });
    }
    await this.repository.createMany(
      lines.map(({ context, terms, quantity, orderDate }) => {
        const scheme = this.schemeOf(terms.schemeBuyQty, terms.schemeFreeQty);
        return {
          purchaseItemId: context.item.id,
          supplierId: context.supplierId,
          supplierQuotationItemId: terms.id,
          uomId: terms.uomId,
          ...quantity,
          currencyCode: terms.currencyCode,
          unitPrice: terms.unitPrice,
          ...contentColumnsOf(terms),
          priceSource: LinePriceSourceValues.QUOTATION,
          ...scheme,
          freePrimaryQty: this.freePrimaryQty(quantity, scheme),
          orderDate,
        };
      }),
    );
    this.logger.log(`Allocated ${lines.length} quotation lines on ${lines[0]?.context.purchase.purchaseNumber}`);
  }

  // Allocates purchase items to their preferred suppliers on each line's order date in one insert, each priced unless its
  // invoice prices it
  async createFromPreferred(lines: PreferredAllocation[]): Promise<void> {
    for (const line of lines) {
      this.assertEditable(line.context);
      this.assertTradesIn(line.context, line.currencyCode);
      this.assertPriced(line.context, line.unitPrice);
    }
    await this.repository.createMany(
      lines.map((line) => {
        const { context, uomId, quantity, currencyCode, unitPrice, schemeBuyQty, schemeFreeQty, orderDate } = line;
        const scheme = this.schemeOf(schemeBuyQty, schemeFreeQty);
        return {
          purchaseItemId: context.item.id,
          supplierId: context.supplierId,
          uomId,
          ...quantity,
          currencyCode,
          unitPrice,
          ...contentColumnsOf(line),
          priceSource: this.priceSourceOf(unitPrice, line.priceSource),
          ...scheme,
          freePrimaryQty: this.freePrimaryQty(quantity, scheme),
          orderDate,
        };
      }),
    );
    this.logger.log(
      `Allocated ${lines.length} items to preferred suppliers on ${lines[0]?.context.purchase.purchaseNumber}`,
    );
  }

  // Changes an allocation's unit, quantity, price, scheme or order date while it is not released, raising its
  // quantity no further than the item still needs save rounding up to a whole unit; on a purchase that requires
  // quotations only the quantity and order date change, and an allocation whose terms change no longer follows its
  // quotation line. An entered price marks it priced by hand; a re-pricing the caller worked out for a new order date
  // takes the list price and its scheme unless a scheme is entered
  async update(
    context: AllocationContext,
    allocation: PurchaseItemAllocation,
    dto: UpdatePurchaseAllocationDto & { contentPrice: ContentPrice | null },
    quantity: AllocationQuantity,
    need: AllocationNeed,
    repriced: AllocationPricing | null,
  ): Promise<void> {
    this.assertEditable(context, allocation);
    const schemeBefore = repriced ?? allocation;
    const scheme = this.schemeOf(
      dto.schemeBuyQty === undefined ? schemeBefore.schemeBuyQty : dto.schemeBuyQty,
      dto.schemeFreeQty === undefined ? schemeBefore.schemeFreeQty : dto.schemeFreeQty,
    );
    const covered = this.coveredPrimaryQty(quantity, scheme);
    if (covered.gt(new Decimal(allocation.primaryUomQty).plus(allocation.freePrimaryQty))) {
      await this.assertWithinNeed(context, need, quantity, scheme, allocation.id);
    }
    const isTermsChange =
      dto.uomId !== undefined ||
      dto.unitPrice !== undefined ||
      dto.schemeBuyQty !== undefined ||
      dto.schemeFreeQty !== undefined;
    if (isTermsChange && context.purchase.quotationsRequired) {
      throw new BadRequestException({
        label: 'Quoted Terms',
        detail: `"${context.purchase.purchaseNumber}" requires quotations, so an allocation keeps its quotation line's unit, price and scheme; only its quantity changes.`,
      });
    }
    const currencyCode = dto.unitPrice?.currency ?? repriced?.currencyCode ?? allocation.currencyCode;
    this.assertTradesIn(context, currencyCode);
    const unitPrice =
      dto.unitPrice === undefined && repriced ? repriced.unitPrice : this.changedUnitPrice(allocation, dto);
    this.assertPriced(context, unitPrice);

    await this.repository.update(allocation.id, {
      supplierQuotationItemId: isTermsChange ? null : allocation.supplierQuotationItemId,
      uomId: dto.uomId ?? allocation.uomId,
      ...quantity,
      currencyCode,
      unitPrice,
      ...(dto.unitPrice !== undefined
        ? enteredContentColumns(dto.contentPrice)
        : contentColumnsOf(repriced ? repriced : allocation)),
      isManualPrice: dto.unitPrice !== undefined || allocation.isManualPrice,
      // A price entered now is by hand; a re-pricing takes the list's source; otherwise the price is as it was
      priceSource: this.priceSourceOf(
        unitPrice,
        dto.unitPrice !== undefined
          ? LinePriceSourceValues.MANUAL
          : repriced
            ? repriced.priceSource
            : allocation.priceSource,
      ),
      ...scheme,
      freePrimaryQty: this.freePrimaryQty(quantity, scheme),
      orderDate: dto.orderDate === undefined ? allocation.orderDate : dto.orderDate,
    });
    this.logger.log(`Updated allocation ${allocation.id} on ${context.purchase.purchaseNumber}`);
  }

  // Moves unreleased allocations to a new order date, each re-priced as the caller worked out where it was priced from the
  // supplier's list, its free goods following the new scheme, in the caller's transaction
  async followOrderDate(moves: OrderDateMove[]): Promise<void> {
    for (const { allocation, orderDate, repriced } of moves) {
      if (!repriced) {
        await this.repository.update(allocation.id, { orderDate });
        continue;
      }
      const scheme = this.schemeOf(repriced.schemeBuyQty, repriced.schemeFreeQty);
      await this.repository.update(allocation.id, {
        orderDate,
        currencyCode: repriced.currencyCode,
        unitPrice: repriced.unitPrice,
        ...contentColumnsOf(repriced),
        priceSource: this.priceSourceOf(repriced.unitPrice, repriced.priceSource),
        ...scheme,
        freePrimaryQty: this.freePrimaryQty(
          { uomQty: allocation.uomQty, primaryUomQty: allocation.primaryUomQty },
          scheme,
        ),
      });
    }
    this.logger.log(`Moved ${pluralize('allocation', moves.length, true)} to a new order date`);
  }

  // Returns one allocation of a purchase
  async findById(purchaseId: string, allocationId: string): Promise<PurchaseAllocationDto> {
    return PurchaseAllocationDto.from(await this.repository.findOnPurchaseOrThrow(purchaseId, allocationId));
  }

  // Returns every allocation of a purchase's items
  findByPurchaseId(purchaseId: string): Promise<PurchaseAllocationRow[]> {
    return this.repository.findByPurchaseId(purchaseId);
  }

  // Returns every allocation of the given purchase items with its supplier, item and unit names, quotation number and
  // progress
  findByItemIds(purchaseItemIds: string[]): Promise<PurchaseAllocationRow[]> {
    return this.repository.findDetailByItemIds(purchaseItemIds);
  }

  // Returns one page of a purchase item's allocations with their supplier and progress, narrowed and ordered by the
  // table's state
  findForItemTable(
    purchaseId: string,
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseAllocationRow[]; count: number }> {
    const fieldMap: FieldMap = {
      supplierId: { column: purchaseItemAllocations.supplierId, type: 'string' },
      uomQty: { column: purchaseItemAllocations.uomQty, type: 'number' },
      primaryUomQty: { column: purchaseItemAllocations.primaryUomQty, type: 'number' },
    };
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 50, offset = 0 } = state.pagination;
    return this.repository.findForItemTable(purchaseId, itemId, {
      where: FilterProcessor.buildWhere(state.filters, fieldMap),
      orderBy: orderBy.length > 0 ? orderBy : [asc(purchaseItemAllocations.createdAt)],
      limit,
      offset,
    });
  }

  // Returns allocations narrowed by the filter with their purchase, how their supplier is bought from, item tracking,
  // units and what their schedule lines hold; only those whose
  // their supplier is bought from in the given way when one is asked for
  async findForOrdering(
    filter: OrderingAllocationFilter,
    boughtBy?: (way: PurchaseWay) => boolean,
  ): Promise<OrderingAllocationRow[]> {
    const allocations = await this.repository.findForOrdering(filter);
    if (!boughtBy) return allocations;
    return allocations.filter((allocation) => allocation.purchaseWay !== null && boughtBy(allocation.purchaseWay));
  }

  // Returns what of an allocation is still to put on a PO in primary units: its quantity less what its schedule lines on
  // POs not cancelled hold, never below zero
  openToOrder(allocation: Pick<OrderingAllocationRow, 'primaryUomQty' | 'scheduledPrimaryQty'>): Decimal {
    return Decimal.max(0, new Decimal(allocation.primaryUomQty).minus(allocation.scheduledPrimaryQty));
  }

  // Returns a supplier's sourced total as money: Σ unit price × quantity of its priced allocations in their currency
  // (zero when they span currencies, zero in the fallback currency when it has none), and whether any is still unpriced
  sourcedTotal(allocations: PricedAllocation[], fallbackCurrencyCode: string): PurchaseSupplierSourcedTotal {
    const priced = allocations.filter(
      (allocation): allocation is PricedAllocation & { unitPrice: bigint } => allocation.unitPrice !== null,
    );
    const currencyCodes = _.uniq(priced.map((allocation) => allocation.currencyCode));
    const currencyCode = currencyCodes[0] ?? allocations[0]?.currencyCode ?? fallbackCurrencyCode;
    const total =
      currencyCodes.length > 1
        ? new Decimal(0)
        : priced.reduce(
            (sum, allocation) => sum.plus(new Decimal(allocation.unitPrice.toString()).times(allocation.uomQty)),
            new Decimal(0),
          );
    return {
      sourcedTotal: CurrencyAmountDto.from(
        BigInt(total.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)),
        currencyCode,
      ),
      hasUnpricedAllocations: priced.length < allocations.length,
    };
  }

  // Keeps the quotation lines that quote a item line, rejecting any requested line that is not a posted, valid line of
  // the purchase's quotations or quotes no item line
  requireQuotedItems<TTerms extends QuotedAllocationTerms>(
    requestedIds: string[],
    terms: TTerms[],
  ): (TTerms & { purchaseItemId: string })[] {
    const quoted = terms.filter((term): term is TTerms & { purchaseItemId: string } => term.purchaseItemId !== null);
    const unavailableCount = _.uniq(requestedIds).length - quoted.length;
    if (unavailableCount === 0) return quoted;
    throw new BadRequestException({
      label: 'Quotation Lines Unavailable',
      detail: `${pluralize('chosen line', unavailableCount, true)} cannot be allocated: not on a quotation of this purchase posted to its site and valid on its item's order date, or quoting none of its items.`,
      errors: [{ field: 'supplierQuotationItemIds', message: 'Not available to allocate' }],
    });
  }

  // Converts the requested primary quantity to whole units of a quotation line: rounds up to the next whole unit, and to
  // the supplier's next order multiple, and returns the primary quantity those units hold
  quotedQuantity(
    requestedPrimaryQty: number,
    primaryPerUnit: number,
    terms: Pick<QuotedAllocationTerms, 'schemeBuyQty' | 'schemeFreeQty'>,
    orderMultiple: number | null,
  ): AllocationQuantity {
    if (primaryPerUnit <= 0) {
      throw new BadRequestException({
        label: 'Unit Too Small',
        detail: 'One unit of the quotation line holds less than the smallest primary quantity that can be recorded.',
        errors: [{ field: 'supplierQuotationItemIds', message: 'Unit cannot be converted' }],
      });
    }
    const scheme = this.schemeOf(terms.schemeBuyQty, terms.schemeFreeQty);
    const uomQty = roundUpToMultiple(
      paidQtyToCover(
        new Decimal(requestedPrimaryQty).dividedBy(primaryPerUnit),
        scheme.schemeBuyQty,
        scheme.schemeFreeQty,
        scheme.hasScheme,
      ),
      orderMultiple,
    );
    return {
      uomQty: uomQty.toNumber(),
      primaryUomQty: uomQty.times(primaryPerUnit).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber(),
    };
  }

  // The day an allocation is priced and sourced on: its own order date, else today
  orderDayOf(orderDate: string | null, today: string): string {
    return orderDate ?? today;
  }

  // The latest day to order so the stock arrives when it is needed: the needed-by date less the supplier's lead time in
  // calendar days, none when nothing is needed by a date; a supplier that gives no lead time delivers the day it is ordered
  orderByOf(neededBy: string | null, leadTimeDays: number | null): string | null {
    if (neededBy === null) return null;
    return formatISO(subDays(parseISO(neededBy), leadTimeDays ?? 0), { representation: 'date' });
  }

  // Whether a line not yet released is ordered after its order-by date, so it cannot arrive when needed
  isLateToOrder(orderBy: string | null, orderDay: string, released: boolean): boolean {
    return !released && orderBy !== null && orderDay > orderBy;
  }

  // Whether the allocation was priced from the supplier's list, so a new order date prices it again: not entered by
  // hand and not taken from a quotation line
  isListPriced(allocation: Pick<PurchaseItemAllocation, 'isManualPrice' | 'supplierQuotationItemId'>): boolean {
    return !allocation.isManualPrice && allocation.supplierQuotationItemId === null;
  }

  // Whether an allocation may change: the purchase is approved, open and still receiving and the allocation is not
  // released
  isEditable(purchase: EditablePurchase, allocation: ReleasableAllocation): boolean {
    return this.isPurchaseSourcing(purchase) && allocation.releasedAt === null;
  }

  // Stamps the given allocations released for ordering by the user at the moment, in the caller's transaction; the caller
  // has checked each one can be ordered
  async release(purchase: AllocationPurchase, allocationIds: string[], userId: string | null): Promise<void> {
    await this.repository.setReleased(allocationIds, { at: new Date(), by: userId });
    this.logger.log(`Released ${pluralize('allocation', allocationIds.length, true)} on ${purchase.purchaseNumber}`);
  }

  // Clears the release of the given allocations, in the caller's transaction; the caller has taken them off their draft
  // POs
  async unrelease(purchase: AllocationPurchase, allocationIds: string[]): Promise<void> {
    await this.repository.setReleased(allocationIds, null);
    this.logger.log(`Unreleased ${pluralize('allocation', allocationIds.length, true)} on ${purchase.purchaseNumber}`);
  }

  // Removes an allocation while it is not released
  async remove(context: AllocationContext, allocation: PurchaseItemAllocation): Promise<void> {
    this.assertEditable(context, allocation);
    await this.repository.delete(allocation.id);
    this.logger.log(`Removed allocation ${allocation.id} from ${context.purchase.purchaseNumber}`);
  }

  // Removes the allocations of a closing purchase's items that were never put on a PO, in the caller's transaction,
  // returning how many it removed
  async removeUnscheduled(purchaseId: string): Promise<number> {
    const removed = await this.repository.deleteUnscheduledForPurchase(purchaseId);
    this.logger.log(`Removed ${pluralize('allocation', removed.length, true)} never ordered on purchase ${purchaseId}`);
    return removed.length;
  }

  // Returns the unit price an update leaves: unchanged when not sent, cleared by null, otherwise the sent price
  private changedUnitPrice(allocation: PurchaseItemAllocation, dto: UpdatePurchaseAllocationDto): bigint | null {
    if (dto.unitPrice === undefined) return allocation.unitPrice;
    if (dto.unitPrice === null) return null;
    return majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice');
  }

  // Returns a scheme with both quantities or neither; hasScheme follows them
  private schemeOf(buyQty: number | null, freeQty: number | null): AllocationScheme {
    if ((buyQty === null) !== (freeQty === null)) {
      throw new BadRequestException({
        label: 'Incomplete Scheme',
        detail: 'A free-goods scheme needs both the quantity bought and the quantity free, or neither.',
        errors: [{ field: buyQty === null ? 'schemeBuyQty' : 'schemeFreeQty', message: 'Required with the other' }],
      });
    }
    return { schemeBuyQty: buyQty, schemeFreeQty: freeQty, hasScheme: buyQty !== null && freeQty !== null };
  }

  // What an allocation of the quantity covers under the scheme, in primary units: the paid quantity and the free goods
  coveredPrimaryQty(quantity: AllocationQuantity, scheme: AllocationScheme): Decimal {
    return new Decimal(quantity.primaryUomQty).plus(this.freePrimaryQty(quantity, scheme));
  }

  // Works out the free primary quantity the scheme earns on the allocated units
  private freePrimaryQty(quantity: AllocationQuantity, scheme: AllocationScheme): number {
    const freeQty = computeFreeQty(quantity.uomQty, scheme.schemeBuyQty, scheme.schemeFreeQty, scheme.hasScheme);
    return new Decimal(freeQty)
      .times(quantity.primaryUomQty)
      .dividedBy(quantity.uomQty)
      .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
      .toNumber();
  }

  // Rejects an allocation change unless the purchase is approved, open and still receiving and, for an existing
  // allocation, it is not released (409)
  private assertEditable(context: AllocationContext, allocation?: ReleasableAllocation): void {
    const { purchase } = context;
    if (purchase.approvalStatus !== PurchaseApprovalStatusValues.APPROVED) {
      throw new ConflictException({
        label: 'Not Approved',
        detail: `"${purchase.purchaseNumber}" is not approved yet; approve it before allocating.`,
      });
    }
    if (!this.isPurchaseSourcing(purchase)) {
      throw new ConflictException({
        label: 'Allocations Locked',
        detail:
          purchase.status === PurchaseStatusValues.OPEN
            ? `"${purchase.purchaseNumber}" is closed for receiving, so its allocations cannot change.`
            : `"${purchase.purchaseNumber}" is ${purchase.status.toLowerCase()}, so its allocations cannot change.`,
      });
    }
    if (allocation && allocation.releasedAt !== null) {
      throw new ConflictException({
        label: 'Allocation Released',
        detail: 'This allocation is released for ordering, so it is locked; unrelease it to change it.',
      });
    }
  }

  // Whether the purchase is open and still receiving, where its allocations may change
  private isPurchaseSourcing(purchase: EditablePurchase): boolean {
    return (
      purchase.approvalStatus === PurchaseApprovalStatusValues.APPROVED &&
      purchase.status === PurchaseStatusValues.OPEN &&
      purchase.receivingClosedAt === null
    );
  }

  // Rejects a second allocation of the same purchase item to the same supplier; the existing one is edited instead
  private async assertNotAllocated(context: AllocationContext, field: string): Promise<void> {
    const existing = await this.repository.findForItemAndSupplier(context.item.id, context.supplierId);
    if (!existing) return;
    throw new ConflictException({
      label: 'Already Allocated',
      detail: 'This item is already allocated to the supplier. Edit that allocation instead.',
      errors: [{ field, message: 'Already allocated to this supplier' }],
    });
  }

  // Rejects an allocation whose paid and free quantity takes the item past its need, unless the item's other allocations
  // fall short of it and one unit less would not reach it — the rounding up to a whole unit, to the whole buy block a
  // scheme's free goods come with, or to the supplier's order multiple, that reaches it (409)
  private async assertWithinNeed(
    context: AllocationContext,
    need: AllocationNeed,
    quantity: AllocationQuantity,
    scheme: AllocationScheme,
    excludeAllocationId?: string,
  ): Promise<void> {
    const others = new Decimal(await this.repository.sumCoveredQtyForItem(context.item.id, excludeAllocationId));
    if (others.plus(this.coveredPrimaryQty(quantity, scheme)).lte(need.primaryQty)) return;
    const left = Decimal.max(0, new Decimal(need.primaryQty).minus(others));
    const mostUnits =
      need.unitPrimaryQty > 0
        ? roundUpToMultiple(
            paidQtyToCover(
              left.dividedBy(need.unitPrimaryQty),
              scheme.schemeBuyQty,
              scheme.schemeFreeQty,
              scheme.hasScheme,
              need.uomDecimals,
            ),
            need.orderMultiple,
          )
        : new Decimal(0);
    if (others.lt(need.primaryQty) && new Decimal(quantity.uomQty).lte(mostUnits)) return;
    const withScheme = scheme.hasScheme ? ' with its free goods' : '';
    throw new ConflictException({
      label: 'More Than Needed',
      detail: `"${need.inventoryItemName}" needs ${need.primaryQty} ${need.primaryUomSymbol} and ${others.toString()} ${need.primaryUomSymbol} ${
        mostUnits.isZero()
          ? 'is already allocated, so nothing more can be allocated.'
          : `is already allocated, so at most ${mostUnits.toString()} ${need.uomSymbol}${withScheme} can be allocated.`
      }`,
      errors: [
        {
          field: 'primaryQty',
          message: mostUnits.isZero() ? 'Already fully allocated' : `At most ${mostUnits.toString()} ${need.uomSymbol}`,
        },
      ],
    });
  }

  // Rejects a currency the supplier does not trade in
  private assertTradesIn(context: AllocationContext, currencyCode: string): void {
    if (context.supplierCurrencies.includes(currencyCode)) return;
    throw new BadRequestException({
      label: 'Currency Not Accepted',
      detail: `This supplier trades in ${context.supplierCurrencies.join(', ')}, not ${currencyCode}.`,
      errors: [{ field: 'unitPrice', message: "Not one of the supplier's currencies" }],
    });
  }

  // Rejects a missing unit price for a supplier its invoice does not price
  private assertPriced(context: AllocationContext, unitPrice: bigint | null): void {
    if (unitPrice !== null || context.allowsUnpriced) return;
    throw new BadRequestException({
      label: 'Unit Price Required',
      detail: 'Enter a unit price; only direct purchases may leave it to the supplier invoice.',
      errors: [{ field: 'unitPrice', message: 'Required for this supplier' }],
    });
  }

  // A line's price source: none while it is unpriced
  private priceSourceOf(unitPrice: bigint | null, source: LinePriceSource | null | undefined): LinePriceSource | null {
    return unitPrice === null || !source ? null : source;
  }
}

// The content columns alone of a price that carries them
function contentColumnsOf({ contentUomId, contentUnitPrice }: ContentPriceColumns): ContentPriceColumns {
  return { contentUomId, contentUnitPrice };
}

// The columns of a price entered for the content, both empty for one entered for the goods themselves
function enteredContentColumns(price: ContentPrice | null): ContentPriceColumns {
  return price ? { contentUomId: price.uomId, contentUnitPrice: price.unitPrice } : NO_CONTENT_PRICE;
}
