import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import {
  type OrderingAllocationRow,
  PurchaseItemAllocationsDomainRepository,
} from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import type { OrderedScheduleLine } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import {
  contentPriceOf,
  type LineContentPrice,
  type OrderedPurchaseOrderLine,
  PurchaseOrderItemsDomainService,
} from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import {
  type OpenDraftKey,
  PurchaseOrdersDomainRepository,
} from '@domain/purchase-orders/repositories/purchase-orders.repository';
import {
  type PurchaseOrderContactSnapshot,
  type PurchaseOrderEnrollmentSnapshot,
  PurchaseOrdersDomainService,
} from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import type { SupplierItemTerms } from '@domain/supplier-items/repositories/supplier-items.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { addDays, formatISO, max, parseISO } from 'date-fns';
import {
  type ExchangeRatio,
  InboundDeliverySourceValues,
  type PurchaseOrder,
  type PurchaseOrderItem,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  ordersFirst as purchaseWayOrdersFirst,
  receivedDirectly,
} from '@/db/schema';
import { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';

export interface PurchaseReceiptInput {
  receivedDate: string;
  supplierDeliveryNoteNumber?: string | null;
  supplierDeliveryNoteDate?: string | null;
}

export interface OpenLinesReceipt {
  siteId: string;
  supplierId: string;
  nothingToReceiveDetail: string;
}

export interface OrderingSite {
  siteId: string;
  legalEntityId: string;
  leCurrencyCode: string;
  siteTimezone?: string;
  exchangeRates?: Map<string, ExchangeRatio>;
  // The site and those of ours that may supply it, as they buy and sell to each other
  siteTaxContexts: SiteTaxContextDto[];
}

export interface DraftOrderRef {
  id: string;
  poNumber: string;
  siteId: string;
  supplierId: string;
  purchasingGroupId: string;
  currencyCode: string;
  isNew: boolean;
}

export interface DraftOrderPlan {
  siteId: string;
  supplierId: string;
  purchasingGroupId: string;
  currencyCode: string;
  fixedOrderDate: string | null;
  legalEntityId: string;
  leCurrencyCode: string;
  draft: Pick<PurchaseOrder, 'id' | 'poNumber'> | null;
  needsRate: boolean;
  allocationIds: string[];
}

export interface DirectOrderLine {
  allocation: OrderingAllocationRow;
  uomQty: number;
  primaryUomQty: number;
  unitPrice: bigint | CurrencyAmountDto;
  // What it charges for the content, null for a price of the goods themselves
  contentPrice: LineContentPrice | null;
}

export interface DirectOrder {
  siteId: string;
  purchasingOrganizationId: string;
  purchasingGroupId: string;
  supplierId: string;
  currencyCode: string;
  exchangeRate: ExchangeRatio;
  orderDate: string;
  lines: DirectOrderLine[];
}

export interface CreatedDirectOrder {
  po: PurchaseOrder;
  lineByAllocation: Map<string, string>;
  lines: PurchaseOrderItem[];
}

export interface ScheduleLinesChange {
  purchaseOrderItemIds: string[];
  deletedOrderNumbers: string[];
}

interface OpenAllocation {
  allocation: OrderingAllocationRow;
  primaryUomQty: Decimal;
}

interface DraftGroup {
  key: OpenDraftKey;
  purchasingOrganizationId: string;
  allocations: OpenAllocation[];
}

@Injectable()
export class PurchaseOrderingService {
  private readonly logger = new Logger(PurchaseOrderingService.name);

  private static readonly CANCELLABLE_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.PENDING_APPROVAL,
    PurchaseOrderStatusValues.APPROVED,
    PurchaseOrderStatusValues.SENT,
    PurchaseOrderStatusValues.CONFIRMED,
  ];

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrdersRepository: PurchaseOrdersDomainRepository,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly allocationsRepository: PurchaseItemAllocationsDomainRepository,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly deliveriesService: InboundDeliveriesDomainService,
    private readonly deliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly goodsReceiptsService: GoodsReceiptsDomainService,
    private readonly mrpsService: InventoryItemMrpsDomainService,
    private readonly internalSupplyService: InternalSupplyService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Puts what each allocation still has to order onto its supplier's open draft PO at its item's site for its item's
  // purchasing group in its currency — an allocation with its own order date onto the draft fixed to that date — one
  // site, supplier, group, currency and date at a time in a fixed order: under a lock on that draft it joins the draft
  // (copying the supplier's terms in force at the site again) or creates one, dated the allocation's order date or else
  // today at the site, in the site's legal entity, each allocation a schedule line on a line of its item, unit, price and
  // scheme, expected when its item is needed or after the supplier's lead time. A second draft made by a racing request
  // is retried once. In the caller's transaction; the allocations are all of the given site
  async addAllocations(allocations: OrderingAllocationRow[], site: OrderingSite): Promise<DraftOrderRef[]> {
    const groups = this.groupForDrafts(allocations);
    const joined: DraftOrderRef[] = [];
    for (const group of groups) {
      const enrollment = await this.supplierTermsService.findBySupplierAndSiteOrThrow(
        group.key.supplierId,
        group.key.siteId,
        {
          purchasingOrganizationId: group.purchasingOrganizationId,
          legalEntityId: site.legalEntityId,
        },
      );
      const terms = await this.supplierItemsService.findTermsAtSite(
        group.key.supplierId,
        { siteId: group.key.siteId, purchasingOrgId: group.purchasingOrganizationId },
        group.allocations.map(({ allocation }) => allocation),
      );
      const join = () => this.database.runInTransaction(() => this.joinDraft(group, { ...enrollment, terms }, site));
      joined.push(
        await join().catch((error: unknown) => {
          if (!this.purchaseOrdersRepository.isOpenDraftConflict(error)) throw error;
          this.logger.warn(
            `Retrying a draft PO for ${group.key.supplierId} at ${group.key.siteId} in ${group.key.currencyCode}`,
          );
          return join();
        }),
      );
    }
    return joined;
  }

  // Creates one confirmed PO of a supplier at a site for what was received or invoiced without an order, in the
  // purchasing organization and group of its allocations' purchase items, each allocation a schedule line at the
  // received quantity on a line of its item, unit, price and scheme, then records what it ordered when the site updates
  // supplier items from its orders, in the caller's transaction
  async createDirectOrder(order: DirectOrder): Promise<CreatedDirectOrder> {
    const enrollment = await this.supplierTermsService.findBySupplierAndSiteOrThrow(order.supplierId, order.siteId, {
      purchasingOrganizationId: order.purchasingOrganizationId,
    });
    const po = await this.purchaseOrdersService.createForPurchase({
      siteId: order.siteId,
      purchasingOrganizationId: order.purchasingOrganizationId,
      purchasingGroupId: order.purchasingGroupId,
      supplierId: order.supplierId,
      paymentTermId: enrollment.paymentTermId,
      currencyCode: order.currencyCode,
      exchangeRate: order.exchangeRate,
      // Received as it is ordered, so the rate given is the one its receipt takes
      exchangeRateFixed: true,
      orderDate: order.orderDate,
      orderDateFixed: false,
      status: PurchaseOrderStatusValues.CONFIRMED,
      enrollment,
      contact: enrollment,
    });
    const currentMrps = await this.mrpsService.findCurrentIds(
      order.lines.map((line) => line.allocation),
      order.currencyCode,
    );
    const lines = await this.purchaseOrderItemsService.addOrMergeLines(
      { ...po, hasPostedGoodsReceipt: false },
      order.lines.map(
        (line): OrderedPurchaseOrderLine => ({
          inventoryItemId: line.allocation.inventoryItemId,
          uomId: line.allocation.uomId,
          mrpId: currentMrps.get(InventoryItemMrpsDomainService.mrpLineKey(line.allocation)) ?? null,
          unitPrice: line.unitPrice,
          contentPrice: line.contentPrice,
          // What was received or invoiced without an order names no source for its price
          priceSource: null,
          scheme: this.schemeOf(line.allocation),
          scheduleLines: [
            {
              allocationId: line.allocation.id,
              deliveryDate: order.orderDate,
              uomQty: line.uomQty,
              primaryUomQty: line.primaryUomQty,
            },
          ],
        }),
      ),
    );
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    await this.purchasingRulesService.recordSentOrder(
      { siteId: order.siteId, supplierId: order.supplierId, poNumber: po.poNumber, orderDate: order.orderDate },
      lines,
    );
    const scheduleLines = await this.scheduleLinesService.findByLineIds(lines.map((line) => line.id));
    const lineByAllocation = new Map(
      scheduleLines.flatMap((scheduleLine) =>
        scheduleLine.purchaseItemAllocationId
          ? [[scheduleLine.purchaseItemAllocationId, scheduleLine.purchaseOrderItemId] as const]
          : [],
      ),
    );
    this.logger.log(`Created confirmed PO ${po.poNumber} for ${order.lines.length} received allocations`);
    return { po, lineByAllocation, lines };
  }

  // Receives a supplier's open confirmed PO lines at a site: a delivery created behind the receipt with each line at what
  // it still has free to receive, then a draft receipt of it, in the caller's transaction
  async receiveOpenLines(
    receipt: OpenLinesReceipt,
    orderLines: PurchaseOrderItemRow[],
    remainingByLine: Map<string, number>,
    input: PurchaseReceiptInput,
  ): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    const open = orderLines.filter((line) => (remainingByLine.get(line.id) ?? 0) > 0);
    if (open.length === 0) {
      throw new BadRequestException({ label: 'Nothing to Receive', detail: receipt.nothingToReceiveDetail });
    }
    const delivery = await this.deliveriesService.createBehindReceipt(
      {
        supplierId: receipt.supplierId,
        siteId: receipt.siteId,
        expectedDeliveryDate: this.dateOf(input.receivedDate),
        supplierDeliveryNoteNumber: input.supplierDeliveryNoteNumber,
        supplierDeliveryNoteDate: input.supplierDeliveryNoteDate,
      },
      InboundDeliverySourceValues.GOODS_RECEIPT,
    );
    await this.deliveryLinesService.addForPurchase(
      delivery,
      open.map((line) => {
        const remaining = new Decimal(remainingByLine.get(line.id) ?? 0);
        return {
          purchaseOrderItemId: line.id,
          quantity: remaining
            .times(line.uomQty)
            .dividedBy(line.primaryUomQty)
            .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
            .toNumber(),
          primaryUomQty: remaining.toNumber(),
        };
      }),
    );
    return this.receiveDelivery(delivery.id, input.receivedDate);
  }

  // Drafts a receipt of a delivery with what is still open on each of its lines, in the caller's transaction
  async receiveDelivery(
    inboundDeliveryId: string,
    receivedDate: string,
  ): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    const delivery = await this.deliveriesService.findDetailOrThrow(inboundDeliveryId);
    const lines = await this.deliveryLinesService.findReceivableOrThrow(delivery);
    return this.goodsReceiptsService.createDraft({
      supplierId: delivery.supplierId,
      inboundDeliveryId: delivery.id,
      siteId: delivery.siteId,
      legalEntityId: delivery.legalEntityId,
      receivedDate,
      lines,
    });
  }

  // Cancels what the given schedule lines still have open on POs past their draft — waiting for approval, approved, sent
  // or confirmed — so their allocations are ready to order again; a PO left with nothing open is cancelled when nothing
  // of it was received and marked delivery completed otherwise, and the order a site of ours keeps for a PO to it
  // follows. In the caller's transaction; returns the PO lines it changed
  async cancelOpen(scheduleLines: OrderedScheduleLine[]): Promise<ScheduleLinesChange> {
    const changedLineIds: string[] = [];
    for (const [purchaseOrderId, ofOrder] of Object.entries(_.groupBy(scheduleLines, 'purchaseOrderId'))) {
      const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
      this.assertCancellable(po);
      const lineIds = _.uniq(ofOrder.map((scheduleLine) => scheduleLine.purchaseOrderItemId));
      const lines = (await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id])).filter((line) =>
        lineIds.includes(line.id),
      );
      const cancelled = await this.scheduleLinesService.cancelOpen(
        lines,
        new Set(ofOrder.map((scheduleLine) => scheduleLine.id)),
      );
      if (cancelled <= 0) continue;
      for (const lineId of lineIds) await this.purchaseOrderItemsService.syncFromScheduleLines(lineId);
      await this.closeIfNothingOpen(po.id);
      await this.internalSupplyService.followPurchaseOrder(po.id);
      changedLineIds.push(...lineIds);
    }
    return { purchaseOrderItemIds: changedLineIds, deletedOrderNumbers: [] };
  }

  // Takes a purchase's schedule lines off every PO they are open on: removed from drafts, cancelled on POs past their
  // draft; schedule lines of cancelled or delivery-completed POs stay as they are. In the caller's transaction
  async withdrawScheduleLines(scheduleLines: OrderedScheduleLine[]): Promise<ScheduleLinesChange> {
    const drafted = scheduleLines.filter((scheduleLine) => scheduleLine.poStatus === PurchaseOrderStatusValues.DRAFT);
    const open = scheduleLines.filter((scheduleLine) =>
      PurchaseOrderingService.CANCELLABLE_STATUSES.includes(scheduleLine.poStatus),
    );
    const removed = await this.removeScheduleLines(drafted);
    const cancelled = await this.cancelOpen(open);
    return {
      purchaseOrderItemIds: [...removed.purchaseOrderItemIds, ...cancelled.purchaseOrderItemIds],
      deletedOrderNumbers: removed.deletedOrderNumbers,
    };
  }

  // Moves a PO back to draft through the given change, first taking over a sibling draft the supplier got meanwhile for
  // the same site, purchasing group, currency and fixed order date: the sibling is deleted before the PO becomes a draft and its lines then
  // join the PO with their schedule lines, so there is never a second draft. In the caller's transaction; returns the
  // change's result and the sibling's number when one was merged
  async backToDraftMerging<T>(
    po: Pick<
      PurchaseOrder,
      'id' | 'siteId' | 'supplierId' | 'purchasingGroupId' | 'currencyCode' | 'orderDate' | 'orderDateFixed'
    >,
    toDraft: () => Promise<T>,
  ): Promise<{ result: T; mergedNumber: string | null }> {
    const key = {
      siteId: po.siteId,
      supplierId: po.supplierId,
      purchasingGroupId: po.purchasingGroupId,
      currencyCode: po.currencyCode,
      fixedOrderDate: po.orderDateFixed ? po.orderDate : null,
    };
    await this.purchaseOrdersRepository.lockOpenDraft(key);
    const sibling = await this.purchaseOrdersRepository.findOpenDraftForUpdate(key);
    const isSibling = sibling !== undefined && sibling.id !== po.id;
    const lines = isSibling ? await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([sibling.id]) : [];
    const scheduleLines = _.groupBy(
      await this.scheduleLinesService.findByLineIds(lines.map((line) => line.id)),
      'purchaseOrderItemId',
    );
    if (isSibling)
      await this.purchaseOrdersService.delete(await this.purchaseOrdersService.findDetailOrThrow(sibling.id));
    const result = await toDraft();
    if (!isSibling) return { result, mergedNumber: null };

    const target = await this.purchaseOrdersService.findDetailOrThrow(po.id);
    await this.purchaseOrderItemsService.addOrMergeLines(
      target,
      lines.map(
        (line): OrderedPurchaseOrderLine => ({
          inventoryItemId: line.inventoryItemId,
          uomId: line.uomId,
          mrpId: line.mrpId,
          unitPrice: line.unitPrice,
          contentPrice: contentPriceOf(line),
          priceSource: line.priceSource,
          scheme: { buyQty: line.schemeBuyQty, freeQty: line.schemeFreeQty, hasScheme: line.hasScheme },
          scheduleLines: (scheduleLines[line.id] ?? []).flatMap((scheduleLine) =>
            scheduleLine.purchaseItemAllocationId
              ? [
                  {
                    allocationId: scheduleLine.purchaseItemAllocationId,
                    deliveryDate: this.notBefore(scheduleLine.deliveryDate, target.orderDate),
                    uomQty: scheduleLine.uomQty,
                    primaryUomQty: scheduleLine.primaryUomQty,
                  },
                ]
              : [],
          ),
        }),
      ),
    );
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    this.logger.log(`Merged draft ${sibling.poNumber} into PO ${target.poNumber}`);
    return { result, mergedNumber: sibling.poNumber };
  }

  // Plans which open draft each site, supplier, purchasing group, currency and fixed order date of the allocations joins,
  // or that a new one is made and whether it needs a rate into the site's legal entity's currency
  async planDrafts(allocations: OrderingAllocationRow[], site: OrderingSite): Promise<DraftOrderPlan[]> {
    const groups = this.groupForDrafts(allocations);
    return Promise.all(
      groups.map(async (group) => {
        const draft = await this.purchaseOrdersRepository.findOpenDraft(group.key);
        return {
          siteId: group.key.siteId,
          supplierId: group.key.supplierId,
          purchasingGroupId: group.key.purchasingGroupId,
          currencyCode: group.key.currencyCode,
          fixedOrderDate: group.key.fixedOrderDate,
          legalEntityId: site.legalEntityId,
          leCurrencyCode: site.leCurrencyCode,
          draft: draft ? { id: draft.id, poNumber: draft.poNumber } : null,
          needsRate: draft === undefined && group.key.currencyCode !== site.leCurrencyCode,
          allocationIds: group.allocations.map(({ allocation }) => allocation.id),
        };
      }),
    );
  }

  // Returns what of an allocation is still to put on a PO, in primary units
  openToOrder(allocation: OrderingAllocationRow): Decimal {
    return this.allocationsService.openToOrder(allocation);
  }

  // Whether a supplier bought this way is ordered from through draft POs rather than received or invoiced first
  ordersFirst(purchaseWay: OrderingAllocationRow['purchaseWay']): boolean {
    return purchaseWay !== null && purchaseWayOrdersFirst(purchaseWay);
  }

  // Returns the rates given into a legal entity's currency, keyed by the currency they convert from: a rate naming that
  // currency wins over one naming none
  ratesInto(
    rates: { currencyCode: string; toCurrencyCode?: string; rate: ExchangeRatio }[] | undefined,
    leCurrencyCode: string,
  ): Map<string, ExchangeRatio> {
    const applicable = (rates ?? []).filter((rate) => !rate.toCurrencyCode || rate.toCurrencyCode === leCurrencyCode);
    return new Map(
      _.sortBy(applicable, (rate) => (rate.toCurrencyCode ? 1 : 0)).map((rate) => [rate.currencyCode, rate.rate]),
    );
  }

  // Rejects ordering in a currency other than the given legal entity's without its rate, naming the currencies
  assertRatesGiven(currencyCodes: string[], rates: Map<string, ExchangeRatio>, leCurrencyCode: string): void {
    const missing = _.uniq(currencyCodes).filter(
      (currencyCode) => currencyCode !== leCurrencyCode && !rates.has(currencyCode),
    );
    if (missing.length === 0) return;
    throw new BadRequestException({
      label: 'Exchange Rate Required',
      detail: `Enter how much 1 ${missing.join(', 1 ')} is in ${leCurrencyCode} to order in ${missing.join(' and ')}.`,
      errors: [{ field: 'exchangeRates', message: `Rate for ${missing.join(', ')}` }],
    });
  }

  // Rejects an order date after today at the site: it records when the supplier was ordered
  assertOrderDateNotAhead(orderDate: string | null | undefined, siteTimezone: string | undefined, field: string): void {
    if (!orderDate) return;
    const today = this.todayAt(siteTimezone);
    if (orderDate <= today) return;
    throw new BadRequestException({
      label: 'Future Order Date',
      detail: `${orderDate} is after today (${today}) at the site; enter the day the supplier was ordered.`,
      errors: [{ field, message: "Order date can't be in the future" }],
    });
  }

  // Returns today's date at the site, in its timezone when it is known
  todayAt(siteTimezone?: string): string {
    if (!siteTimezone) return formatISO(new Date(), { representation: 'date' });
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: siteTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  // Returns the calendar date of a date-time
  dateOf(dateTime: string): string {
    return formatISO(parseISO(dateTime), { representation: 'date' });
  }

  // Takes the given schedule lines off their draft POs, so their allocations are ready to order again: each line follows
  // what is left on it, a line left without schedule lines goes and a draft left without lines is deleted. In the
  // caller's transaction; returns the PO lines it changed and the drafts it deleted
  async removeScheduleLines(scheduleLines: OrderedScheduleLine[]): Promise<ScheduleLinesChange> {
    const change: ScheduleLinesChange = { purchaseOrderItemIds: [], deletedOrderNumbers: [] };
    for (const [purchaseOrderId, ofOrder] of Object.entries(_.groupBy(scheduleLines, 'purchaseOrderId'))) {
      const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
      await this.scheduleLinesService.removeFromDraft(
        po,
        ofOrder.map((scheduleLine) => scheduleLine.id),
      );
      const lineIds = _.uniq(ofOrder.map((scheduleLine) => scheduleLine.purchaseOrderItemId));
      await this.purchaseOrderItemsService.removeUnscheduledLines(po, lineIds);
      const left = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
      for (const line of left.filter((row) => lineIds.includes(row.id))) {
        await this.purchaseOrderItemsService.syncFromScheduleLines(line.id);
      }
      change.purchaseOrderItemIds.push(...lineIds);
      if (left.length === 0) {
        await this.purchaseOrdersService.delete({ ...po, status: PurchaseOrderStatusValues.DRAFT });
        change.deletedOrderNumbers.push(po.poNumber);
        continue;
      }
      await this.purchaseOrdersService.syncTotalAmount(po.id);
    }
    return change;
  }

  // Deletes the confirmed POs a direct receipt or invoice drafted once no delivery, receipt or invoice line names them
  // any more and none of their receipts is posted, freeing their allocations as their schedule lines go with their lines,
  // in the caller's transaction
  async removeEmptyDirectOrders(purchaseOrderIds: string[]): Promise<void> {
    const unreferenced = await this.purchaseOrdersRepository.findUnreferencedIds(_.uniq(purchaseOrderIds));
    for (const id of unreferenced) {
      const po = await this.purchaseOrdersService.findDetailOrThrow(id);
      const isDirect =
        po.status === PurchaseOrderStatusValues.CONFIRMED &&
        receivedDirectly({ ordering: po.ordering, fromOwnSite: po.supplyingSiteId !== null });
      if (!isDirect || po.hasPostedGoodsReceipt) continue;
      await this.purchaseOrdersService.deleteUnused(po);
    }
  }

  // Joins one site, supplier, purchasing group, currency and fixed order date's allocations onto its open draft PO under a
  // lock, creating the draft in the site's legal entity and the purchases' purchasing organization when there is none —
  // fixed to that order date when the group has one, else dated today at the site — and returns it. A draft to one of
  // our own sites is priced by the supplying company's catalog as it is made, when an invoice follows
  private async joinDraft(
    group: DraftGroup,
    enrollment: PurchaseOrderEnrollmentSnapshot &
      PurchaseOrderContactSnapshot & { paymentTermId: string | null; terms: Map<string, SupplierItemTerms> },
    site: OrderingSite,
  ): Promise<DraftOrderRef> {
    await this.purchaseOrdersRepository.lockOpenDraft(group.key);
    const existing = await this.purchaseOrdersRepository.findOpenDraftForUpdate(group.key);
    const po =
      existing ??
      (await this.purchaseOrdersService.createForPurchase({
        siteId: group.key.siteId,
        legalEntityId: site.legalEntityId,
        purchasingOrganizationId: group.purchasingOrganizationId,
        purchasingGroupId: group.key.purchasingGroupId,
        supplierId: group.key.supplierId,
        paymentTermId: enrollment.paymentTermId,
        currencyCode: group.key.currencyCode,
        exchangeRate: this.purchaseOrdersService.resolveExchangeRateOrThrow(
          group.key.currencyCode,
          site.leCurrencyCode,
          site.exchangeRates?.get(group.key.currencyCode),
        ),
        orderDate: group.key.fixedOrderDate ?? this.todayAt(site.siteTimezone),
        exchangeRateFixed: false,
        orderDateFixed: group.key.fixedOrderDate !== null,
        status: PurchaseOrderStatusValues.DRAFT,
        enrollment,
        contact: enrollment,
      }));
    if (existing) await this.purchaseOrdersService.refreshSnapshot(existing, enrollment);
    const currentMrps = await this.mrpsService.findCurrentIds(
      group.allocations.map(({ allocation }) => allocation),
      po.currencyCode,
    );
    const contentPrices = await this.uomConversionsService.findContentPrices(
      group.allocations.map(({ allocation }) => allocation),
    );
    const [{ allocation: first }] = group.allocations;
    const { supplyingSiteId } = first;
    const catalogPriced =
      supplyingSiteId !== null && existing
        ? await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([existing.id])
        : [];
    // What an item already costs on the draft, so more of it from one of our sites joins its line and is priced with it
    const draftPriceOf = (allocation: OrderingAllocationRow): bigint => {
      const line = catalogPriced.find(
        (one) => one.inventoryItemId === allocation.inventoryItemId && one.uomId === allocation.uomId,
      );
      return line ? line.unitPrice : 0n;
    };
    await this.purchaseOrderItemsService.addOrMergeLines(
      { ...po, hasPostedGoodsReceipt: false },
      group.allocations.map(({ allocation, primaryUomQty }, index) => ({
        inventoryItemId: allocation.inventoryItemId,
        uomId: allocation.uomId,
        mrpId: currentMrps.get(InventoryItemMrpsDomainService.mrpLineKey(allocation)) ?? null,
        unitPrice:
          allocation.unitPrice === null && allocation.purchaseWay?.fromOwnSite === true
            ? draftPriceOf(allocation)
            : this.allocationsRepository.requireUnitPrice(allocation),
        contentPrice: contentPrices[index],
        priceSource: allocation.priceSource,
        scheme: this.schemeOf(allocation),
        scheduleLines: [
          {
            allocationId: allocation.id,
            deliveryDate: this.notBefore(
              allocation.neededBy ??
                this.dateAfter(
                  po.orderDate,
                  enrollment.terms.get(SupplierItemsDomainService.termsKey(allocation))?.leadTimeDays ?? 0,
                ),
              po.orderDate,
            ),
            uomQty: this.uomQtyOf(allocation, primaryUomQty),
            primaryUomQty: primaryUomQty.toNumber(),
          },
        ],
      })),
    );
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    if (supplyingSiteId !== null) {
      await this.internalSupplyService.priceDraft(
        await this.purchaseOrdersService.findDetailOrThrow(po.id),
        this.internalSupplyService.sitesOf(
          { receivingSiteId: group.key.siteId, supplyingSiteId },
          site.siteTaxContexts,
        ),
      );
    }
    this.logger.log(
      `${existing ? 'Joined' : 'Created'} draft PO ${po.poNumber} with ${group.allocations.length} allocations`,
    );
    return {
      id: po.id,
      poNumber: po.poNumber,
      siteId: po.siteId,
      supplierId: po.supplierId,
      purchasingGroupId: po.purchasingGroupId,
      currencyCode: po.currencyCode,
      isNew: !existing,
    };
  }

  // Groups the allocations with quantity still to order by their item's site, supplier, their item's purchasing group,
  // currency and their own order date — one PO each (SAP ME59N's per-plant and per-purchasing-group splits, and a PO
  // dated when the supplier was ordered) — in a fixed order so concurrent requests lock their drafts the same way round
  private groupForDrafts(allocations: OrderingAllocationRow[]): DraftGroup[] {
    const open = allocations.flatMap((allocation): OpenAllocation[] => {
      const primaryUomQty = this.openToOrder(allocation);
      return primaryUomQty.gt(0) ? [{ allocation, primaryUomQty }] : [];
    });
    const byKey = _.groupBy(
      open,
      ({ allocation }) =>
        `${allocation.siteId}|${allocation.supplierId}|${allocation.purchasingGroupId}|${allocation.currencyCode}|${allocation.orderDate ?? ''}`,
    );
    return _.sortBy(Object.keys(byKey)).map((key) => {
      const [{ allocation }] = byKey[key];
      return {
        key: {
          siteId: allocation.siteId,
          supplierId: allocation.supplierId,
          purchasingGroupId: allocation.purchasingGroupId,
          currencyCode: allocation.currencyCode,
          fixedOrderDate: allocation.orderDate,
        },
        purchasingOrganizationId: allocation.purchasingOrganizationId,
        allocations: byKey[key],
      };
    });
  }

  // Rejects cancelling schedule lines on a PO that is not past its draft and still open (409)
  private assertCancellable(po: Pick<PurchaseOrder, 'poNumber' | 'status'>): void {
    if (PurchaseOrderingService.CANCELLABLE_STATUSES.includes(po.status)) return;
    throw new ConflictException({
      label: 'Cannot Cancel',
      detail: `"${po.poNumber}" is ${po.status}; only what is open on a PO waiting for approval, approved, sent or confirmed can be cancelled.`,
    });
  }

  // Cancels a PO nothing of which is left open, or marks its delivery completed when something of it was received, in the
  // caller's transaction
  private async closeIfNothingOpen(purchaseOrderId: string): Promise<void> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const scheduleLines = _.groupBy(
      await this.scheduleLinesService.findByLineIds(lines.map((line) => line.id)),
      'purchaseOrderItemId',
    );
    const isOpen = lines.some((line) => {
      const due = (scheduleLines[line.id] ?? []).reduce(
        (total, scheduleLine) =>
          total.plus(new Decimal(scheduleLine.primaryUomQty).minus(scheduleLine.cancelledPrimaryQty)),
        new Decimal(0),
      );
      return due.gt(line.receivedPrimaryQty);
    });
    if (isOpen) return;
    const isReceived = lines.some((line) => new Decimal(line.receivedPrimaryQty).gt(0));
    if (!isReceived) {
      await this.purchaseOrdersService.changeStatus(po, PurchaseOrderStatusValues.CANCELLED);
      return;
    }
    if (po.status !== PurchaseOrderStatusValues.CONFIRMED) return;
    await this.purchaseOrdersService.completeDelivery(po);
    await this.purchaseOrderItemsService.cancelRemaining(po.id);
    await this.purchaseOrdersService.syncProgress([po.id]);
  }

  // Returns an allocation's scheme as a PO line takes it
  private schemeOf(allocation: Pick<OrderingAllocationRow, 'schemeBuyQty' | 'schemeFreeQty' | 'hasScheme'>) {
    return { buyQty: allocation.schemeBuyQty, freeQty: allocation.schemeFreeQty, hasScheme: allocation.hasScheme };
  }

  // Converts a primary quantity of an allocation to its unit at the allocation's own ratio
  private uomQtyOf(
    allocation: Pick<OrderingAllocationRow, 'uomQty' | 'primaryUomQty'>,
    primaryUomQty: Decimal,
  ): number {
    return primaryUomQty
      .times(allocation.uomQty)
      .dividedBy(allocation.primaryUomQty)
      .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
      .toNumber();
  }

  // Returns the later of two dates
  private notBefore(date: string, earliest: string): string {
    return formatISO(max([parseISO(date), parseISO(earliest)]), { representation: 'date' });
  }

  // Returns the date a number of days after a date
  private dateAfter(date: string, days: number): string {
    return formatISO(addDays(parseISO(date), days), { representation: 'date' });
  }
}
