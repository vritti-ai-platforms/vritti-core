import 'reflect-metadata';
import type {
  ChargeAllocation,
  ChargeLine,
  CostingSlice,
  DeliveryCostLine,
  ReceiptQuant,
  SupplierBillingCostingDomainRepository,
} from '../repositories/supplier-billing-costing.repository';
import type { SupplierBillingLinesDomainRepository } from '../repositories/supplier-billing-lines.repository';
import { type CostedInvoice, SupplierBillingCostingDomainService } from './supplier-billing-costing.service';

const invoice: CostedInvoice = { id: 'inv-1', status: 'POSTED', documentNumber: 'INV-1' };

const slice: CostingSlice = {
  supplierBillingLineId: 'line-1',
  invoicedPrimaryQty: 100,
  freePrimaryQty: 0,
  netAmount: 12000n,
  currencyCode: 'INR',
  exchangeRate: { fromUnits: 1, toUnits: 1 },
  orderedPrimaryQty: 100,
  orderedFreePrimaryQty: 0,
  orderedTotalPrice: 10000n,
  contentUnitPrice: null,
  lotUomQty: null,
  lotPrimaryUomQty: null,
  orderCurrencyCode: 'INR',
  receiptExchangeRate: { fromUnits: 1, toUnits: 1 },
  invoicedReceiptPrimaryQty: 100,
  receivedPrimaryQty: 100,
  quantId: 'quant-1',
  quantQuantity: 50,
  quantInflowQty: 100,
};

const charge: ChargeLine = {
  id: 'charge-1',
  unitPrice: 500n,
  discountAmount: 0n,
  currencyCode: 'INR',
  exchangeRate: { fromUnits: 1, toUnits: 1 },
};

const quants: ReceiptQuant[] = [
  { quantId: 'quant-1', receivedPrimaryQty: 100, unitCost: 100n, quantQuantity: 100, quantInflowQty: 100 },
  { quantId: 'quant-2', receivedPrimaryQty: 100, unitCost: 300n, quantQuantity: 0, quantInflowQty: 100 },
];

const chargeAllocation: ChargeAllocation = {
  quantId: 'quant-1',
  allocatedAmount: 125n,
  quantQuantity: 100,
  quantInflowQty: 100,
};

const deliveryCostLine: DeliveryCostLine = {
  id: 'freight-1',
  unitPrice: 700n,
  discountAmount: 0n,
  currencyCode: 'INR',
  exchangeRate: { fromUnits: 1, toUnits: 1 },
  settledQuantity: 50,
  category: 'FREIGHT',
  goodsReceiptItemId: 'gri-1',
  receiptQuantity: 100,
  receiptStockValue: 1000n,
};

function setup() {
  const repository = {
    findDeliveryCostLines: jest.fn().mockResolvedValue([deliveryCostLine]),
    findReceiptItemQuants: jest.fn().mockResolvedValue(quants),
    findCostingSlices: jest.fn().mockResolvedValue([slice]),
    findChargeLines: jest.fn().mockResolvedValue([charge]),
    findReceiptQuants: jest.fn().mockResolvedValue(quants),
    findAllocationsBySources: jest.fn().mockResolvedValue([chargeAllocation]),
  };
  const linesRepository = { update: jest.fn(), clearVariance: jest.fn() };
  const service = new SupplierBillingCostingDomainService(
    repository as unknown as SupplierBillingCostingDomainRepository,
    linesRepository as unknown as SupplierBillingLinesDomainRepository,
  );
  return { service, repository, linesRepository };
}

describe('SupplierBillingCostingDomainService.planItemCosting', () => {
  it('revalues the invoiced quant by the final cost change, books it and records the consumed share as variance', async () => {
    const plan = await setup().service.planItemCosting(invoice, 'INR', 'apply');
    expect(plan.removedCostSourceIds).toEqual([]);
    expect(plan.revaluations).toEqual([{ quantId: 'quant-1', costDelta: 2000n, onHandDelta: 1000n }]);
    expect(plan.lineVariances).toEqual([{ lineId: 'line-1', varianceAmount: 1000n }]);
    expect(plan.bookings).toEqual([
      {
        cost: expect.objectContaining({
          category: 'ITEM',
          totalAmount: 2000n,
          sourceType: 'SUPPLIER_BILLING',
          sourceId: 'inv-1',
          vendorRef: 'INV-1',
        }),
        allocations: [{ quantId: 'quant-1', allocatedAmount: 2000n }],
      },
    ]);
  });

  it('takes the revaluation back and removes the invoice cost on reversal', async () => {
    const plan = await setup().service.planItemCosting(invoice, 'INR', 'reverse');
    expect(plan.removedCostSourceIds).toEqual(['inv-1']);
    expect(plan.revaluations).toEqual([{ quantId: 'quant-1', costDelta: -2000n, onHandDelta: -1000n }]);
    expect(plan.bookings).toEqual([]);
    expect(plan.lineVariances).toEqual([]);
  });
});

describe('SupplierBillingCostingDomainService.planChargeCosting', () => {
  it('lands a charge on the receipt quants by value, the consumed share being its variance', async () => {
    const plan = await setup().service.planChargeCosting(invoice, 'INR', 'apply');
    expect(plan.revaluations).toEqual([
      { quantId: 'quant-1', costDelta: 125n, onHandDelta: 125n },
      { quantId: 'quant-2', costDelta: 375n, onHandDelta: 0n },
    ]);
    expect(plan.bookings).toEqual([
      {
        cost: expect.objectContaining({
          category: 'UNPLANNED_DELIVERY_COST',
          totalAmount: 500n,
          sourceId: 'charge-1',
        }),
        allocations: [
          { quantId: 'quant-1', allocatedAmount: 125n },
          { quantId: 'quant-2', allocatedAmount: 375n },
        ],
      },
    ]);
    expect(plan.lineVariances).toEqual([{ lineId: 'charge-1', varianceAmount: 375n }]);
  });

  it('takes back exactly what each charge allocated and removes its costs on reversal', async () => {
    const plan = await setup().service.planChargeCosting(invoice, 'INR', 'reverse');
    expect(plan.removedCostSourceIds).toEqual(['charge-1']);
    expect(plan.revaluations).toEqual([{ quantId: 'quant-1', costDelta: -125n, onHandDelta: -125n }]);
  });
});

describe('SupplierBillingCostingDomainService variances', () => {
  it('records and clears line variances on the invoice lines', async () => {
    const { service, linesRepository } = setup();
    await service.recordVariances([{ lineId: 'line-1', varianceAmount: 10n }]);
    await service.clearVariances('inv-1');
    expect(linesRepository.update).toHaveBeenCalledWith('line-1', { varianceAmount: 10n });
    expect(linesRepository.clearVariance).toHaveBeenCalledWith('inv-1');
  });
});

describe('SupplierBillingCostingDomainService.planDeliveryCostCosting', () => {
  it('moves stock only by what the invoice charges above what the receipt took for the quantity it covers', async () => {
    const plan = await setup().service.planDeliveryCostCosting(invoice, 'INR', 'apply');
    expect(plan.revaluations).toEqual([
      { quantId: 'quant-1', costDelta: 100n, onHandDelta: 100n },
      { quantId: 'quant-2', costDelta: 100n, onHandDelta: 0n },
    ]);
    expect(plan.bookings).toEqual([
      {
        cost: expect.objectContaining({ category: 'FREIGHT', totalAmount: 200n, sourceId: 'freight-1' }),
        allocations: [
          { quantId: 'quant-1', allocatedAmount: 100n },
          { quantId: 'quant-2', allocatedAmount: 100n },
        ],
      },
    ]);
    expect(plan.lineVariances).toEqual([{ lineId: 'freight-1', varianceAmount: 100n }]);
  });

  it('takes value off the stock when the invoice charges less, and nothing when it charges the same', async () => {
    const { service, repository } = setup();
    repository.findDeliveryCostLines.mockResolvedValue([{ ...deliveryCostLine, unitPrice: 400n }]);
    const less = await service.planDeliveryCostCosting(invoice, 'INR', 'apply');
    expect(less.revaluations.map((revaluation) => revaluation.costDelta)).toEqual([-50n, -50n]);
    expect(less.bookings[0].cost.totalAmount).toBe(-100n);

    repository.findDeliveryCostLines.mockResolvedValue([{ ...deliveryCostLine, unitPrice: 500n }]);
    const same = await service.planDeliveryCostCosting(invoice, 'INR', 'apply');
    expect(same).toEqual({ removedCostSourceIds: [], revaluations: [], bookings: [], lineVariances: [] });
  });

  it('takes back exactly what was allocated on reversal', async () => {
    const plan = await setup().service.planDeliveryCostCosting(invoice, 'INR', 'reverse');
    expect(plan.removedCostSourceIds).toEqual(['freight-1']);
    expect(plan.revaluations).toEqual([{ quantId: 'quant-1', costDelta: -125n, onHandDelta: -125n }]);
  });
});
