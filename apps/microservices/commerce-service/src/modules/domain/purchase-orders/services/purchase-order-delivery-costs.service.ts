import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type BilledCostCategory,
  CostCategoryValues,
  convertMinorAt,
  type DeliveryCostRule,
  type DeliveryCostShare,
  deliveryCostBasisNeeded,
  deliveryCostBillerError,
  deliveryCostNeedsRate,
  deliveryCostReceived,
  deliveryCostSharesIn,
  deliveryCostUnitError,
  deliveryCostUnitQuantity,
  type ExchangeRatio,
  type MissingCostBasis,
  MissingCostBasisValues,
  type NewPurchaseOrderDeliveryCost,
  type NewPurchaseOrderDeliveryCostReceipt,
  type NewPurchaseOrderItemDeliveryCost,
  type PurchaseOrder,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  resolveExchangeRatio,
  type StoredDeliveryCostRule,
  storedDeliveryCostRule,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import {
  MissingDeliveryCostBasisDto,
  PurchaseOrderDeliveryCostDto,
  PurchaseOrderDeliveryCostsDto,
} from '../dto/entity/purchase-order-delivery-costs.dto';
import type {
  AddPurchaseOrderDeliveryCostDto,
  PurchaseOrderDeliveryCostRuleDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '../dto/request/purchase-order-delivery-cost.dto';
import {
  type DeliveryCostOrder,
  type DeliveryCostOrderLine,
  type LineCostUnit,
  type OrderDeliveryCost,
  PurchaseOrderDeliveryCostsDomainRepository,
  type SupplierTerm,
  type UncountedLine,
} from '../repositories/purchase-order-delivery-costs.repository';

// What of an order decides whether its delivery costs may change
export type DeliveryCostEditableOrder = Pick<
  PurchaseOrder,
  'id' | 'poNumber' | 'status' | 'supplierId' | 'supplyingSiteId' | 'currencyCode'
> & { hasPostedGoodsReceipt: boolean };

export interface DeliveryCostReceiptMove {
  goodsReceiptItemId: string;
  purchaseOrderItemId: string;
  acceptedPrimaryQty: Decimal.Value;
  // What the order's currency is worth in the legal entity's as the receipt values the item
  exchangeRate: ExchangeRatio;
  // What the item's import consignment bears instead of its order
  borneByConsignment: BilledCostCategory[];
}

// What a goods receipt's item takes of its order line's delivery costs, in the legal entity's currency
export interface ReceivedDeliveryCost {
  goodsReceiptItemId: string;
  category: BilledCostCategory;
  stockValue: bigint;
}

export interface DeliveryCostClearingMove {
  receiptId: string;
  quantity: number;
}

@Injectable()
export class PurchaseOrderDeliveryCostsDomainService {
  private readonly logger = new Logger(PurchaseOrderDeliveryCostsDomainService.name);

  private static readonly EDITABLE_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.DRAFT,
    PurchaseOrderStatusValues.SENT,
    PurchaseOrderStatusValues.CONFIRMED,
  ];

  constructor(private readonly repository: PurchaseOrderDeliveryCostsDomainRepository) {}

  // Copies onto a new order the delivery costs agreed with its supplier for everything ordered from it, one of a kind,
  // and works them out, in the caller's transaction. An order to one of our own sites is priced by that company's
  // catalog and takes none
  async copySupplierTerms(purchaseOrderId: string): Promise<void> {
    const order = await this.findTermedOrder(purchaseOrderId);
    if (!order) return;
    const terms = this.termsOfOrder(await this.repository.findSupplierTerms(order), order);
    await this.repository.createMany(terms.map((term) => this.costFromTerm(order, term, null)));
    if (terms.length > 0) this.logger.log(`Copied ${terms.length} delivery costs onto PO ${order.poNumber}`);
    await this.sync(purchaseOrderId);
  }

  // Adds a delivery cost entered on an order, for all its lines or for one of them, in the caller's transaction
  async add(po: DeliveryCostEditableOrder, dto: AddPurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.assertEditable(po);
    const purchaseOrderItemId = dto.purchaseOrderItemId ?? null;
    if (purchaseOrderItemId && !(await this.repository.isLineOfOrder(purchaseOrderItemId, po.id))) {
      throw new NotFoundException('Purchase order line item not found.');
    }
    const rule = await this.storedRule(dto, po.currencyCode, purchaseOrderItemId !== null);
    const costs = await this.repository.findCosts(po.id);
    this.assertKindFree(costs, { purchaseOrderItemId, category: dto.category, calculation: rule.calculation });
    await this.repository.createMany([
      {
        purchaseOrderId: po.id,
        purchaseOrderItemId,
        supplierDeliveryCostId: null,
        category: dto.category,
        ...rule,
        payeeSupplierId: await this.payeeOf(dto, po, dto.category, null),
        isChanged: true,
      },
    ]);
    await this.sync(po.id);
    this.logger.log(`Added a delivery cost to PO ${po.poNumber}`);
    return { success: true, message: `Delivery cost added to purchase order "${po.poNumber}".` };
  }

  // Changes how a delivery cost on an order is charged or who is paid it; it no longer follows the supplier's terms,
  // in the caller's transaction
  async update(po: DeliveryCostEditableOrder, dto: UpdatePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.assertEditable(po);
    const costs = await this.repository.findCosts(po.id);
    const cost = this.findOnOrderOrThrow(costs, dto.id);
    const rule = await this.storedRule(dto, po.currencyCode, cost.purchaseOrderItemId !== null);
    this.assertKindFree(
      costs.filter((other) => other.id !== cost.id),
      { purchaseOrderItemId: cost.purchaseOrderItemId, category: cost.category, calculation: rule.calculation },
    );
    await this.repository.update(cost.id, {
      ...rule,
      payeeSupplierId: await this.payeeOf(dto, po, cost.category, cost.payeeSupplierId),
      isChanged: true,
      amountCurrencyCode: null,
    });
    await this.sync(po.id);
    this.logger.log(`Changed delivery cost ${cost.id} on PO ${po.poNumber}`);
    return { success: true, message: `Delivery cost updated on purchase order "${po.poNumber}".` };
  }

  // Works out an order's delivery costs again after its lines changed, in the caller's transaction: lines new to the
  // order take the costs agreed for their items, a cost not changed on the order follows the supplier's term and its
  // breaks, one agreed in another currency is converted at the order's rate from it, and every line gets its share.
  // A cost with no rate to convert at charges nothing and waits for one
  async sync(purchaseOrderId: string): Promise<void> {
    const order = await this.findTermedOrder(purchaseOrderId);
    if (!order) return;
    await this.copyItemTerms(order);
    const costs = await this.repository.findCosts(order.id);
    if (costs.length === 0) return;
    const lines = await this.repository.findLines(order.id);
    const rules = new Map(costs.map((cost) => [cost.id, this.ruleOf(cost)]));
    const units = await this.repository.findCostUnits(
      order.id,
      _.uniq(costs.flatMap((cost) => rules.get(cost.id)?.uomId ?? [])),
    );
    const currencyOf = (cost: OrderDeliveryCost) =>
      cost.amountCurrencyCode === null ? order.currencyCode : cost.amountCurrencyCode;
    const ratios = await this.ratiosInto(
      order,
      costs.flatMap((cost) =>
        deliveryCostNeedsRate(this.ruleOf(cost), currencyOf(cost), order.currencyCode) ? currencyOf(cost) : [],
      ),
    );

    const shares: NewPurchaseOrderItemDeliveryCost[] = [];
    for (const cost of costs) {
      const rule = rules.get(cost.id) as StoredDeliveryCostRule & DeliveryCostRule;
      const currencyCode = currencyOf(cost);
      const ratio = ratios.get(currencyCode);
      const charged = this.linesChargedBy(cost, costs, lines);
      const lineShares = deliveryCostSharesIn(
        rule,
        charged.map((line) => this.costLine(line, rule, units)),
        currencyCode,
        order.currencyCode,
        ratio === undefined ? null : ratio,
      );
      shares.push(...lineShares.map((share) => this.shareRow(order.id, cost.id, share)));
      await this.repository.update(cost.id, {
        wholeOrder: rule.wholeOrder,
        distribution: rule.distribution,
        amount: rule.amount,
        percent: rule.percent === null ? null : new Decimal(rule.percent).toNumber(),
        uomId: rule.uomId,
        isRatePending: ratio === undefined && deliveryCostNeedsRate(rule, currencyCode, order.currencyCode),
        value: lineShares.reduce((total, share) => total + share.value, 0n),
      });
    }
    await this.repository.replaceShares(order.id, shares);
  }

  // Works out an order's delivery costs again after an item on it was given what they are charged by, in the caller's
  // transaction
  async workOutAgain(po: DeliveryCostEditableOrder): Promise<SuccessResponseDto> {
    this.assertEditable(po);
    await this.sync(po.id);
    return { success: true, message: `Delivery costs worked out again on purchase order "${po.poNumber}".` };
  }

  // Refuses to move an order on while a delivery cost on it can't be worked out, naming the items and what each lacks;
  // one whose items have been given it since is worked out first, in the caller's transaction
  async requireWorkedOut(po: Pick<PurchaseOrder, 'id' | 'poNumber'>, label: string): Promise<void> {
    if ((await this.repository.findUncountedLines(po.id)).length === 0) return;
    await this.sync(po.id);
    const missing = this.missingBasisOf(await this.repository.findUncountedLines(po.id));
    if (missing.length === 0) return;
    const reasons = missing.map((each) => this.missingReason(each));
    throw new BadRequestException({
      label,
      detail: `The delivery costs of "${po.poNumber}" are not known yet: ${reasons.join('; ')}.`,
      errors: reasons.map((message) => ({ field: 'deliveryCosts', message })),
    });
  }

  // Drops an order's delivery costs and takes its supplier's again, after the order moved to another supplier, in the
  // caller's transaction
  async reset(purchaseOrderId: string): Promise<void> {
    await this.repository.clear(purchaseOrderId);
    await this.copySupplierTerms(purchaseOrderId);
  }

  // Records what a goods receipt takes of its order lines' delivery costs — each share in proportion to what the line
  // has received, leaving out what an import consignment bears — as owed to who is paid, and returns it in the legal
  // entity's currency to add to the stock's value, in the caller's transaction and before the lines' received
  // quantities move
  async accrueReceipt(moves: DeliveryCostReceiptMove[], leCurrencyCode: string): Promise<ReceivedDeliveryCost[]> {
    const shares = await this.repository.findReceivableShares(_.uniq(moves.map((move) => move.purchaseOrderItemId)));
    if (shares.length === 0) return [];
    const sharesByLine = _.groupBy(shares, 'purchaseOrderItemId');
    const receivedByLine = new Map<string, Decimal>();
    const receipts: NewPurchaseOrderDeliveryCostReceipt[] = [];
    const received: ReceivedDeliveryCost[] = [];
    for (const move of moves) {
      const lineShares = sharesByLine[move.purchaseOrderItemId];
      if (!lineShares) continue;
      const [line] = lineShares;
      const before = receivedByLine.get(move.purchaseOrderItemId) ?? new Decimal(line.receivedPrimaryQty);
      receivedByLine.set(move.purchaseOrderItemId, before.plus(move.acceptedPrimaryQty));
      for (const share of lineShares) {
        if (move.borneByConsignment.includes(share.category)) continue;
        const value = deliveryCostReceived(
          share.value,
          new Decimal(share.primaryUomQty).plus(share.freePrimaryQty),
          before,
          move.acceptedPrimaryQty,
        );
        if (value <= 0n) continue;
        const stockValue = convertMinorAt(value, share.currencyCode, leCurrencyCode, move.exchangeRate);
        receipts.push({
          purchaseOrderId: share.purchaseOrderId,
          itemDeliveryCostId: share.itemDeliveryCostId,
          goodsReceiptItemId: move.goodsReceiptItemId,
          payeeSupplierId: share.payeeSupplierId,
          quantity: new Decimal(move.acceptedPrimaryQty).toNumber(),
          value,
          stockValue,
        });
        received.push({ goodsReceiptItemId: move.goodsReceiptItemId, category: share.category, stockValue });
      }
    }
    await this.repository.createReceipts(receipts);
    return received;
  }

  // Moves what invoices have settled of what goods receipts took, in the caller's transaction
  async applyClearing(moves: DeliveryCostClearingMove[], direction: 'apply' | 'reverse'): Promise<void> {
    const sign = direction === 'apply' ? 1 : -1;
    for (const move of moves) {
      await this.repository.moveCleared(move.receiptId, sign * move.quantity);
    }
  }

  // Names another supplier as who bills what a goods receipt took, while no invoice has settled any of it
  async setReceiptPayee(
    po: Pick<PurchaseOrder, 'id' | 'supplierId'>,
    receiptId: string,
    payeeSupplierId: string,
  ): Promise<SuccessResponseDto> {
    const receipt = await this.repository.findReceipt(receiptId);
    if (!receipt || receipt.purchaseOrderId !== po.id) {
      throw new NotFoundException('Delivery cost not found on this purchase order.');
    }
    if (receipt.clearedQuantity > 0) {
      throw new ConflictException({
        label: 'Already Invoiced',
        detail: 'An invoice has settled part of this delivery cost, so who bills it can no longer change.',
      });
    }
    await this.assertBills(payeeSupplierId, po, receipt.category, receipt.payeeSupplierId);
    await this.repository.setReceiptPayee(receipt.id, payeeSupplierId);
    return { success: true, message: 'Delivery cost will be billed by the supplier picked.' };
  }

  // An order's goods, freight, insurance and customs with each delivery cost, what every line takes of it, and what
  // goods receipts took and invoices settled
  async findForOrder(
    po: Pick<PurchaseOrder, 'id' | 'totalAmount' | 'currencyCode'>,
  ): Promise<PurchaseOrderDeliveryCostsDto> {
    const [costs, shares, receipts, uncounted] = await Promise.all([
      this.repository.findCostViews(po.id),
      this.repository.findShareViews(po.id),
      this.repository.findReceiptViews(po.id),
      this.repository.findUncountedLines(po.id),
    ]);
    const sharesByCost = _.groupBy(shares, 'deliveryCostId');
    const receiptsByCost = _.groupBy(receipts, 'deliveryCostId');
    const uncountedByCost = _.groupBy(uncounted, 'deliveryCostId');
    const isKnown = (cost: { id: string; isRatePending: boolean }) =>
      !cost.isRatePending && uncountedByCost[cost.id] === undefined;
    const totalOf = (category: BilledCostCategory) => {
      const ofCategory = costs.filter((cost) => cost.category === category);
      return ofCategory.every(isKnown) ? ofCategory.reduce((total, cost) => total + cost.value, 0n) : null;
    };
    const amountOf = (value: bigint | null) => (value === null ? null : CurrencyAmountDto.from(value, po.currencyCode));
    const freight = totalOf(CostCategoryValues.FREIGHT);
    const insurance = totalOf(CostCategoryValues.INSURANCE);
    const customs = totalOf(CostCategoryValues.CUSTOMS);
    const isAllKnown = freight !== null && insurance !== null && customs !== null;

    const dto = new PurchaseOrderDeliveryCostsDto();
    dto.goodsAmount = CurrencyAmountDto.from(po.totalAmount, po.currencyCode);
    dto.freightAmount = amountOf(freight);
    dto.insuranceAmount = amountOf(insurance);
    dto.customsAmount = amountOf(customs);
    dto.totalAmount = amountOf(isAllKnown ? po.totalAmount + freight + insurance + customs : null);
    dto.missing = await this.missingOnOrder(po.id, uncounted);
    dto.costs = costs.map((cost) =>
      PurchaseOrderDeliveryCostDto.from(
        cost,
        sharesByCost[cost.id] ?? [],
        receiptsByCost[cost.id] ?? [],
        new Set(_.map(uncountedByCost[cost.id], 'purchaseOrderItemId')),
        po.currencyCode,
      ),
    );
    return dto;
  }

  // The currencies an order's delivery costs wait for a rate from
  findPendingRateCurrencies(purchaseOrderId: string): Promise<string[]> {
    return this.repository.findPendingRateCurrencies(purchaseOrderId);
  }

  // Removes a delivery cost from an order, in the caller's transaction
  async remove(po: DeliveryCostEditableOrder, id: string): Promise<SuccessResponseDto> {
    this.assertEditable(po);
    const cost = this.findOnOrderOrThrow(await this.repository.findCosts(po.id), id);
    await this.repository.delete(cost.id);
    await this.sync(po.id);
    this.logger.log(`Removed delivery cost ${cost.id} from PO ${po.poNumber}`);
    return { success: true, message: `Delivery cost removed from purchase order "${po.poNumber}".` };
  }

  // What the items of an order's uncounted lines lack, each saying whether it has been given it since
  private async missingOnOrder(
    purchaseOrderId: string,
    uncounted: UncountedLine[],
  ): Promise<MissingDeliveryCostBasisDto[]> {
    if (uncounted.length === 0) return [];
    const [lines, units] = await Promise.all([
      this.repository.findLines(purchaseOrderId),
      this.repository.findCostUnits(purchaseOrderId, _.uniq(uncounted.flatMap((each) => each.uomId ?? []))),
    ]);
    const lineById = _.keyBy(lines, 'id');
    const stillUncounted = uncounted.filter(
      (each) => this.costLine(lineById[each.purchaseOrderItemId], each, units).unitQuantity === null,
    );
    const stillMissing = new Set(this.missingBasisOf(stillUncounted).map((each) => this.missingKey(each)));
    return this.missingBasisOf(uncounted).map((each) => ({
      ...each,
      isNowKnown: !stillMissing.has(this.missingKey(each)),
    }));
  }

  // What each item of the lines lacks, once: its weight, net weight or volume, or a size for one unit
  private missingBasisOf(uncounted: UncountedLine[]): Omit<MissingDeliveryCostBasisDto, 'isNowKnown'>[] {
    const missing = uncounted.flatMap((line) => {
      const basis = deliveryCostBasisNeeded(line.calculation);
      if (basis === null) return [];
      const { inventoryItemId, itemName } = line;
      const uomSymbol = basis === MissingCostBasisValues.CONVERSION ? line.uomSymbol : null;
      return [{ inventoryItemId, itemName, basis, uomSymbol }];
    });
    return _.uniqBy(missing, (each) => this.missingKey(each));
  }

  private missingKey(each: Omit<MissingDeliveryCostBasisDto, 'isNowKnown'>): string {
    return `${each.inventoryItemId}|${each.basis}|${each.uomSymbol}`;
  }

  private missingReason(each: Omit<MissingDeliveryCostBasisDto, 'isNowKnown'>): string {
    const lacks: Record<MissingCostBasis, string> = {
      WEIGHT: 'has no weight',
      NET_WEIGHT: 'has no net weight',
      VOLUME: 'has no volume',
      CONVERSION: `can't be counted in ${each.uomSymbol}`,
    };
    return `${each.itemName} ${lacks[each.basis]}`;
  }

  // An order that takes delivery costs from a supplier's terms: one of a purchasing organization to an outside supplier
  private async findTermedOrder(
    purchaseOrderId: string,
  ): Promise<(DeliveryCostOrder & { purchasingOrganizationId: string }) | undefined> {
    const order = await this.repository.findOrder(purchaseOrderId);
    if (!order || order.supplyingSiteId !== null || order.purchasingOrganizationId === null) return undefined;
    return { ...order, purchasingOrganizationId: order.purchasingOrganizationId };
  }

  // Gives the lines new to an order the delivery costs agreed for their items, once per line
  private async copyItemTerms(order: DeliveryCostOrder & { purchasingOrganizationId: string }): Promise<void> {
    const newLineIds = await this.repository.findLineIdsWithoutTerms(order.id);
    if (newLineIds.length === 0) return;
    const itemTerms = _.groupBy(await this.repository.findItemTerms(order), 'lineId');
    await this.repository.createMany(
      Object.entries(itemTerms).flatMap(([lineId, ofLine]) =>
        this.termsOfOrder(_.map(ofLine, 'term'), order).map((term) => this.costFromTerm(order, term, lineId)),
      ),
    );
    await this.repository.markTermsCopied(newLineIds);
  }

  private costFromTerm(
    order: DeliveryCostOrder,
    term: SupplierTerm,
    purchaseOrderItemId: string | null,
  ): NewPurchaseOrderDeliveryCost {
    return {
      purchaseOrderId: order.id,
      purchaseOrderItemId,
      supplierDeliveryCostId: term.id,
      category: term.category,
      calculation: term.calculation,
      wholeOrder: term.wholeOrder,
      distribution: term.distribution,
      amount: term.amount,
      percent: term.percent,
      uomId: term.uomId,
      payeeSupplierId: term.payeeSupplierId === null ? order.supplierId : term.payeeSupplierId,
      isChanged: false,
      amountCurrencyCode: term.currencyCode === order.currencyCode ? null : term.currencyCode,
    };
  }

  // Of the terms in force, the one an order takes of each kind — freight, insurance or customs charged one way: the one
  // agreed in the order's currency, else in the currency the supplier is usually ordered from in, else the first by
  // currency
  private termsOfOrder(terms: SupplierTerm[], order: DeliveryCostOrder): SupplierTerm[] {
    const preference = (term: SupplierTerm) =>
      term.currencyCode === order.currencyCode ? 0 : term.currencyCode === order.supplierCurrencyCode ? 1 : 2;
    return Object.values(_.groupBy(terms, (term) => `${term.category}|${term.calculation}`)).map(
      (ofKind) => _.sortBy(ofKind, [preference, 'currencyCode'])[0],
    );
  }

  // What each of the currencies is worth in the order's: the rate the order already keeps from it, else the
  // organization's purchasing rate on the order's date, which the order keeps from then on; none where neither says
  private async ratiosInto(order: DeliveryCostOrder, currencyCodes: string[]): Promise<Map<string, ExchangeRatio>> {
    const ratios = new Map<string, ExchangeRatio>([[order.currencyCode, UNIT_EXCHANGE_RATIO]]);
    const unknown: string[] = [];
    for (const currencyCode of _.uniq(currencyCodes)) {
      const kept = order.conversionRates[currencyCode];
      if (kept) ratios.set(currencyCode, kept);
      else unknown.push(currencyCode);
    }
    if (unknown.length === 0) return ratios;
    const rates = await this.repository.findPurchasingRates([...unknown, order.currencyCode], order.orderDate);
    if (!rates) return ratios;
    const found: Record<string, ExchangeRatio> = {};
    for (const currencyCode of unknown) {
      const ratio = resolveExchangeRatio(rates.rule, currencyCode, order.currencyCode, rates.entries);
      if (ratio) found[currencyCode] = ratio;
    }
    if (_.isEmpty(found)) return ratios;
    await this.repository.setConversionRates(order.id, { ...order.conversionRates, ...found });
    for (const [currencyCode, ratio] of Object.entries(found)) ratios.set(currencyCode, ratio);
    return ratios;
  }

  // How a cost on an order is charged: as the supplier's term says, with its breaks, until it is changed on the order
  // or the term is gone; then as the order itself says
  private ruleOf(cost: OrderDeliveryCost): StoredDeliveryCostRule & DeliveryCostRule {
    const source = !cost.isChanged && cost.term ? cost.term : cost;
    return {
      calculation: cost.calculation,
      wholeOrder: source.wholeOrder,
      distribution: source.distribution,
      amount: source.amount,
      percent: source.percent,
      uomId: source.uomId,
      scales: !cost.isChanged && cost.term ? cost.term.scales : [],
    };
  }

  // The lines a cost is charged on: its own line, or every line without a cost of the same kind of its own
  private linesChargedBy(
    cost: OrderDeliveryCost,
    costs: OrderDeliveryCost[],
    lines: DeliveryCostOrderLine[],
  ): DeliveryCostOrderLine[] {
    if (cost.purchaseOrderItemId !== null) return lines.filter((line) => line.id === cost.purchaseOrderItemId);
    const withOwn = new Set(
      costs
        .filter(
          (other) =>
            other.purchaseOrderItemId !== null &&
            other.category === cost.category &&
            other.calculation === cost.calculation,
        )
        .map((other) => other.purchaseOrderItemId),
    );
    return lines.filter((line) => !withOwn.has(line.id));
  }

  // A line as a delivery cost is charged on it: its goods value, what it orders with its free goods, and that counted,
  // weighed or measured in the cost's unit when the item can be
  private costLine(
    line: DeliveryCostOrderLine,
    rule: Pick<StoredDeliveryCostRule, 'calculation' | 'uomId'>,
    units: LineCostUnit[],
  ) {
    const quantity = new Decimal(line.primaryUomQty).plus(line.freePrimaryQty);
    const unit = units.find((each) => each.lineId === line.id && each.uomId === rule.uomId);
    return {
      id: line.id,
      value: line.totalPrice,
      quantity,
      unitQuantity: unit ? deliveryCostUnitQuantity(rule.calculation, quantity, unit, line) : null,
    };
  }

  private shareRow(
    purchaseOrderId: string,
    deliveryCostId: string,
    share: DeliveryCostShare,
  ): NewPurchaseOrderItemDeliveryCost {
    return {
      purchaseOrderId,
      deliveryCostId,
      purchaseOrderItemId: share.lineId,
      basisQuantity: share.basisQuantity,
      value: share.value,
    };
  }

  // Checks what was entered against how the cost is charged and returns what the order stores
  private async storedRule(
    dto: PurchaseOrderDeliveryCostRuleDto,
    currencyCode: string,
    forOneLine: boolean,
  ): Promise<StoredDeliveryCostRule> {
    const { rule, errors } = storedDeliveryCostRule(dto, currencyCode, forOneLine);
    if (rule.uomId) {
      const unitError = deliveryCostUnitError(rule.calculation, await this.repository.findUnitMeasure(rule.uomId));
      if (unitError) errors.push({ field: 'uomId', message: unitError });
    }
    if (errors.length === 0) return rule;
    throw new BadRequestException({
      label: 'Check the Delivery Cost',
      detail: 'Some of what was entered does not fit how this delivery cost is charged.',
      errors,
    });
  }

  // Who bills a cost: the supplier named, else the order's own
  private async payeeOf(
    dto: Pick<PurchaseOrderDeliveryCostRuleDto, 'payeeSupplierId'>,
    po: Pick<PurchaseOrder, 'supplierId'>,
    category: BilledCostCategory,
    current: string | null,
  ): Promise<string> {
    if (dto.payeeSupplierId === undefined) return po.supplierId;
    await this.assertBills(dto.payeeSupplierId, po, category, current);
    return dto.payeeSupplierId;
  }

  // Refuses who bills a cost unless it is the order's supplier, whoever bills it already, or a supplier marked for it
  private async assertBills(
    supplierId: string,
    po: Pick<PurchaseOrder, 'supplierId'>,
    category: BilledCostCategory,
    current: string | null,
  ): Promise<void> {
    if (supplierId === po.supplierId || supplierId === current) return;
    if (await this.repository.isBiller(supplierId, category)) return;
    throw new BadRequestException(deliveryCostBillerError(category));
  }

  private findOnOrderOrThrow(costs: OrderDeliveryCost[], id: string): OrderDeliveryCost {
    const cost = costs.find((each) => each.id === id);
    if (!cost) throw new NotFoundException('Delivery cost not found on this purchase order.');
    return cost;
  }

  // An order, or a line of it, takes one cost of a kind: freight, insurance or customs charged one way
  private assertKindFree(
    costs: OrderDeliveryCost[],
    kind: Pick<OrderDeliveryCost, 'purchaseOrderItemId' | 'category' | 'calculation'>,
  ): void {
    const taken = costs.some(
      (cost) =>
        cost.purchaseOrderItemId === kind.purchaseOrderItemId &&
        cost.category === kind.category &&
        cost.calculation === kind.calculation,
    );
    if (!taken) return;
    throw new ConflictException({
      label: 'Already on the Order',
      detail: 'The order already has this delivery cost charged this way. Change that one instead.',
      errors: [{ field: 'calculation', message: 'Already on the order' }],
    });
  }

  // Delivery costs change while the order's lines can: before it is past confirmation and before any goods receipt
  private assertEditable(po: DeliveryCostEditableOrder): void {
    if (po.supplyingSiteId !== null) {
      throw new BadRequestException({
        label: 'No Delivery Costs',
        detail: `"${po.poNumber}" is an order to one of our own sites, priced by that company's catalog; it carries no delivery costs.`,
      });
    }
    const isEditableStatus = PurchaseOrderDeliveryCostsDomainService.EDITABLE_STATUSES.includes(po.status);
    if (isEditableStatus && !po.hasPostedGoodsReceipt) return;
    throw new BadRequestException({
      label: 'Cannot Change Delivery Costs',
      detail: `"${po.poNumber}" is ${po.status} or has a posted goods receipt, so its delivery costs are locked.`,
    });
  }
}
