import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import _ from '@vritti/api-sdk/lodash';
import { allocateByWeight } from '@vritti/api-sdk/money';
import {
  amountAtContent,
  type CostCategory,
  CostCategoryValues,
  CostDistributionMethodValues,
  CostSourceTypeValues,
  convertMinorAt,
  type NewInventoryItemCost,
  onHandPart,
  type SupplierBilling,
} from '@/db/schema';
import {
  type ChargeLine,
  type CostingSlice,
  type DeliveryCostLine,
  type ReceiptQuant,
  SupplierBillingCostingDomainRepository,
} from '../repositories/supplier-billing-costing.repository';
import {
  type DeliveryCostClearing,
  SupplierBillingLinesDomainRepository,
} from '../repositories/supplier-billing-lines.repository';

export type CostingDirection = 'apply' | 'reverse';

export type CostedInvoice = Pick<SupplierBilling, 'id' | 'status' | 'documentNumber'>;

export type QuantCostAllocation = {
  quantId: string;
  allocatedAmount: bigint;
};

export type QuantRevaluation = {
  quantId: string;
  costDelta: bigint;
  onHandDelta: bigint;
};

export type CostBooking = {
  cost: NewInventoryItemCost;
  allocations: QuantCostAllocation[];
};

export type LineVariance = {
  lineId: string;
  varianceAmount: bigint;
};

export type CostingPlan = {
  removedCostSourceIds: string[];
  revaluations: QuantRevaluation[];
  bookings: CostBooking[];
  lineVariances: LineVariance[];
};

@Injectable()
export class SupplierBillingCostingDomainService {
  constructor(
    private readonly repository: SupplierBillingCostingDomainRepository,
    private readonly linesRepository: SupplierBillingLinesDomainRepository,
  ) {}

  // Records each line's variance once its costing is applied, in the caller's transaction
  async recordVariances(lineVariances: LineVariance[]): Promise<void> {
    for (const { lineId, varianceAmount } of lineVariances) {
      await this.linesRepository.update(lineId, { varianceAmount });
    }
  }

  // Clears the variance of every line of an invoice once its costing is reversed, in the caller's transaction
  async clearVariances(supplierBillingId: string): Promise<void> {
    await this.linesRepository.clearVariance(supplierBillingId);
  }

  // What each line of an invoice settling a delivery cost settles of what a goods receipt took
  findDeliveryCostClearing(supplierBillingId: string): Promise<DeliveryCostClearing[]> {
    return this.linesRepository.findDeliveryCostClearing(supplierBillingId);
  }

  // What each line of an invoice settling a cost of an import consignment charges for it before tax, in the legal
  // entity's currency
  async findImportCostCharges(
    supplierBillingId: string,
    leCurrencyCode: string,
  ): Promise<{ lineId: string; consignmentCostId: string; value: bigint }[]> {
    const lines = await this.repository.findImportCostLines(supplierBillingId);
    return lines.map((line) => ({
      lineId: line.id,
      consignmentCostId: line.consignmentCostId,
      value: convertMinorAt(line.unitPrice - line.discountAmount, line.currencyCode, leCurrencyCode, line.exchangeRate),
    }));
  }

  // Plans moving the stock each item line invoices from its provisional receipt cost to the line's final cost; the consumed
  // share's difference is the line's variance
  async planItemCosting(
    invoice: CostedInvoice,
    leCurrencyCode: string,
    direction: CostingDirection,
  ): Promise<CostingPlan> {
    const slices = await this.repository.findCostingSlices(invoice.id);
    const sign = direction === 'apply' ? 1 : -1;
    const plan = this.emptyPlan();
    if (direction === 'reverse') plan.removedCostSourceIds.push(invoice.id);

    const allocations: QuantCostAllocation[] = [];
    for (const [lineId, lineSlices] of Object.entries(_.groupBy(slices, 'supplierBillingLineId'))) {
      const [line] = lineSlices;
      const costChangePerUnit = this.costChangePerUnit(line, leCurrencyCode).times(sign);
      if (costChangePerUnit.isZero()) continue;

      let lineVariance = 0n;
      for (const [quantId, quantSlices] of Object.entries(_.groupBy(lineSlices, 'quantId'))) {
        const revaluation = this.revalueInvoicedShare(quantId, quantSlices, costChangePerUnit);
        plan.revaluations.push(revaluation);
        lineVariance += revaluation.costDelta - revaluation.onHandDelta;
        if (revaluation.costDelta !== 0n) allocations.push({ quantId, allocatedAmount: revaluation.costDelta });
      }
      if (direction === 'apply') plan.lineVariances.push({ lineId, varianceAmount: lineVariance });
    }

    if (direction === 'reverse' || allocations.length === 0) return plan;
    plan.bookings.push(this.priceVarianceBooking(invoice, leCurrencyCode, allocations));
    return plan;
  }

  // Plans landing each charge line on the quants of the invoice's receipt lots, pro rata by their value, as a cost of the
  // line's category; the consumed share is the line's variance. Reversing takes back exactly what was allocated
  async planChargeCosting(
    invoice: CostedInvoice,
    leCurrencyCode: string,
    direction: CostingDirection,
  ): Promise<CostingPlan> {
    const charges = await this.repository.findChargeLines(invoice.id);
    if (charges.length === 0) return this.emptyPlan();
    if (direction === 'reverse') return this.planChargeReversal(charges.map((charge) => charge.id));

    const plan = this.emptyPlan();
    const quants = await this.repository.findReceiptQuants(invoice.id);
    const weights = quants.map((quant) =>
      new Decimal(quant.receivedPrimaryQty).times(quant.unitCost.toString()).toNumber(),
    );
    for (const charge of charges) {
      const amount = convertMinorAt(
        charge.unitPrice - charge.discountAmount,
        charge.currencyCode,
        leCurrencyCode,
        charge.exchangeRate,
      );
      if (amount <= 0n || quants.length === 0) continue;
      this.planChargeLanding(plan, invoice, leCurrencyCode, charge, amount, quants, allocateByWeight(amount, weights));
    }
    return plan;
  }

  // Plans settling the delivery costs an invoice's lines settle: what a goods receipt added to the stock's value for
  // the quantity a line covers is settled, and only what the line invoices above or below it moves the stock of that
  // receipt, by quantity, as more or less freight, insurance or customs; the consumed share is the line's variance.
  // Reversing takes back exactly what was allocated
  async planDeliveryCostCosting(
    invoice: CostedInvoice,
    leCurrencyCode: string,
    direction: CostingDirection,
  ): Promise<CostingPlan> {
    const lines = await this.repository.findDeliveryCostLines(invoice.id);
    if (lines.length === 0) return this.emptyPlan();
    if (direction === 'reverse') return this.planChargeReversal(lines.map((line) => line.id));

    const plan = this.emptyPlan();
    for (const line of lines) {
      const difference = this.deliveryCostDifference(line, leCurrencyCode);
      if (difference === 0n) continue;
      const quants = await this.repository.findReceiptItemQuants(line.goodsReceiptItemId);
      if (quants.length === 0) continue;
      const magnitude = difference < 0n ? -difference : difference;
      const slices = allocateByWeight(
        magnitude,
        quants.map((quant) => quant.receivedPrimaryQty),
      ).map((slice) => (difference < 0n ? -slice : slice));
      this.planLanding(plan, quants, slices, line.id, {
        category: line.category,
        totalAmount: difference,
        currencyCode: leCurrencyCode,
        distributionMethod: CostDistributionMethodValues.BY_QUANTITY,
        vendorRef: invoice.documentNumber,
        notes: 'Planned delivery cost difference',
      });
    }
    return plan;
  }

  // Returns how much a line's final cost per primary unit differs from the provisional cost its receipt valued it at
  private costChangePerUnit(line: CostingSlice, leCurrencyCode: string): Decimal {
    return this.finalUnitCost(line, leCurrencyCode).minus(this.provisionalUnitCost(line, leCurrencyCode));
  }

  // Returns the provisional cost goods receipt posting valued the stock at, at the rate that receipt kept, per primary
  // unit in the legal entity's currency
  private provisionalUnitCost(line: CostingSlice, leCurrencyCode: string): Decimal {
    const orderedPrimaryQty = new Decimal(line.orderedPrimaryQty);
    const orderedTotal =
      line.contentUnitPrice !== null && line.lotUomQty !== null && line.lotPrimaryUomQty !== null
        ? amountAtContent(line.contentUnitPrice, orderedPrimaryQty, {
            uomQty: line.lotUomQty,
            primaryUomQty: line.lotPrimaryUomQty,
          })
        : line.orderedTotalPrice;
    const orderedTotalInLeCurrency = convertMinorAt(
      orderedTotal,
      line.orderCurrencyCode,
      leCurrencyCode,
      line.receiptExchangeRate,
    );
    return new Decimal(orderedTotalInLeCurrency.toString())
      .div(orderedPrimaryQty.plus(line.orderedFreePrimaryQty))
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  }

  // Returns the final cost per primary unit: what the line invoices net of discount and before tax, over invoiced + free
  private finalUnitCost(line: CostingSlice, leCurrencyCode: string): Decimal {
    const invoicedNetInLeCurrency = convertMinorAt(
      line.netAmount,
      line.currencyCode,
      leCurrencyCode,
      line.exchangeRate,
    );
    return new Decimal(invoicedNetInLeCurrency.toString())
      .div(this.invoicedPrimaryWithFree(line))
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  }

  // Returns the primary units a line invoices, free goods included
  private invoicedPrimaryWithFree(line: CostingSlice): Decimal {
    return new Decimal(line.invoicedPrimaryQty).plus(line.freePrimaryQty);
  }

  // Revalues one quant by the line's cost change on the share of it the line invoices, spread over the receipt lines the lot
  // was put away on
  private revalueInvoicedShare(
    quantId: string,
    quantSlices: CostingSlice[],
    costChangePerUnit: Decimal,
  ): QuantRevaluation {
    const [{ quantQuantity, quantInflowQty }] = quantSlices;
    const invoicedPrimaryInQuant = quantSlices.reduce(
      (total, slice) =>
        total.plus(
          new Decimal(slice.receivedPrimaryQty)
            .times(this.invoicedPrimaryWithFree(slice))
            .div(slice.invoicedReceiptPrimaryQty),
        ),
      new Decimal(0),
    );
    const costDelta = BigInt(
      costChangePerUnit.times(invoicedPrimaryInQuant).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    );
    return { quantId, costDelta, onHandDelta: onHandPart(costDelta, quantQuantity, quantInflowQty) };
  }

  // Books the price variance an invoice's item lines laid on its quants as a cost of the items, summed per quant
  private priceVarianceBooking(
    invoice: CostedInvoice,
    leCurrencyCode: string,
    allocations: QuantCostAllocation[],
  ): CostBooking {
    const allocatedByQuant = Object.entries(_.groupBy(allocations, 'quantId')).map(([quantId, quantAllocations]) => ({
      quantId,
      allocatedAmount: quantAllocations.reduce((total, allocation) => total + allocation.allocatedAmount, 0n),
    }));
    return {
      cost: {
        category: CostCategoryValues.ITEM,
        totalAmount: allocatedByQuant.reduce((total, allocation) => total + allocation.allocatedAmount, 0n),
        currencyCode: leCurrencyCode,
        sourceType: CostSourceTypeValues.SUPPLIER_BILLING,
        sourceId: invoice.id,
        distributionMethod: CostDistributionMethodValues.BY_QUANTITY,
        unallocatedAmount: 0n,
        vendorRef: invoice.documentNumber,
        notes: 'Supplier invoice price variance',
      },
      allocations: allocatedByQuant,
    };
  }

  // Adds one charge's landing to the plan as an unplanned delivery cost: one amount, no kind of its own
  private planChargeLanding(
    plan: CostingPlan,
    invoice: CostedInvoice,
    leCurrencyCode: string,
    charge: ChargeLine,
    amount: bigint,
    quants: ReceiptQuant[],
    slices: bigint[],
  ): void {
    this.planLanding(plan, quants, slices, charge.id, {
      category: CostCategoryValues.UNPLANNED_DELIVERY_COST,
      totalAmount: amount,
      currencyCode: leCurrencyCode,
      distributionMethod: CostDistributionMethodValues.BY_VALUE,
      vendorRef: invoice.documentNumber,
      notes: 'Supplier invoice charge',
    });
  }

  // Adds an invoice line's landing on quants to the plan: a revaluation per quant it reaches, its cost booking under
  // the line and the line's variance, the share that fell on stock already gone
  private planLanding(
    plan: CostingPlan,
    quants: ReceiptQuant[],
    slices: bigint[],
    lineId: string,
    cost: {
      category: CostCategory;
      totalAmount: bigint;
      currencyCode: string;
      distributionMethod: NewInventoryItemCost['distributionMethod'];
      vendorRef: string;
      notes: string;
    },
  ): void {
    let variance = 0n;
    const allocations: QuantCostAllocation[] = [];
    for (const [index, quant] of quants.entries()) {
      const slice = slices[index];
      if (slice === 0n) continue;
      const onHandDelta = onHandPart(slice, quant.quantQuantity, quant.quantInflowQty);
      plan.revaluations.push({ quantId: quant.quantId, costDelta: slice, onHandDelta });
      variance += slice - onHandDelta;
      allocations.push({ quantId: quant.quantId, allocatedAmount: slice });
    }
    plan.bookings.push({
      cost: {
        ...cost,
        sourceType: CostSourceTypeValues.SUPPLIER_BILLING,
        sourceId: lineId,
        unallocatedAmount: 0n,
      },
      allocations,
    });
    plan.lineVariances.push({ lineId, varianceAmount: variance });
  }

  // What a line settling a delivery cost invoices above (or below) what the goods receipt added to the stock's value
  // for the quantity it covers, in the legal entity's currency
  private deliveryCostDifference(line: DeliveryCostLine, leCurrencyCode: string): bigint {
    const invoiced = convertMinorAt(
      line.unitPrice - line.discountAmount,
      line.currencyCode,
      leCurrencyCode,
      line.exchangeRate,
    );
    const settled = BigInt(
      new Decimal(line.receiptStockValue.toString())
        .times(line.settledQuantity)
        .dividedBy(line.receiptQuantity)
        .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        .toFixed(0),
    );
    return invoiced - settled;
  }

  // Plans taking back exactly what the charge lines allocated to each quant and removing their costs
  private async planChargeReversal(chargeIds: string[]): Promise<CostingPlan> {
    const plan = this.emptyPlan();
    plan.removedCostSourceIds.push(...chargeIds);
    for (const allocation of await this.repository.findAllocationsBySources(chargeIds)) {
      const onHandDelta = onHandPart(allocation.allocatedAmount, allocation.quantQuantity, allocation.quantInflowQty);
      plan.revaluations.push({
        quantId: allocation.quantId,
        costDelta: -allocation.allocatedAmount,
        onHandDelta: -onHandDelta,
      });
    }
    return plan;
  }

  // Returns a plan that changes nothing
  private emptyPlan(): CostingPlan {
    return { removedCostSourceIds: [], revaluations: [], bookings: [], lineVariances: [] };
  }
}
