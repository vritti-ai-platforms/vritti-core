import 'reflect-metadata';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import type { PurchaseOrderDeliveryCostsDomainService } from '@domain/purchase-orders/services/purchase-order-delivery-costs.service';
import type {
  CostingPlan,
  SupplierBillingCostingDomainService,
} from '@domain/supplier-billing/services/supplier-billing-costing.service';
import type { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';
import { SupplierBillingRecostingService } from './supplier-billing-recosting.service';

const itemPlan: CostingPlan = {
  removedCostSourceIds: ['inv-1'],
  revaluations: [{ quantId: 'quant-1', costDelta: 20n, onHandDelta: 10n }],
  bookings: [],
  lineVariances: [{ lineId: 'line-1', varianceAmount: 10n }],
};
const emptyPlan: CostingPlan = { removedCostSourceIds: [], revaluations: [], bookings: [], lineVariances: [] };

function setup() {
  const calls: string[] = [];
  const record = (name: string) => jest.fn(async () => void calls.push(name));
  const costing = {
    planItemCosting: jest.fn().mockResolvedValue(itemPlan),
    planChargeCosting: jest.fn().mockResolvedValue(emptyPlan),
    planDeliveryCostCosting: jest.fn().mockResolvedValue(emptyPlan),
    findDeliveryCostClearing: jest.fn().mockResolvedValue([{ receiptId: 'receipt-1', quantity: 5 }]),
    findImportCostCharges: jest.fn().mockResolvedValue([]),
    recordVariances: record('recordVariances'),
    clearVariances: record('clearVariances'),
  };
  const quants = {
    removeCostsBySources: record('removeCostsBySources'),
    revalueQuant: jest.fn(async () => {
      calls.push('revalueQuant');
      return { inventoryItemId: 'item-1', siteId: 'site-1' };
    }),
    bookCost: record('bookCost'),
  };
  const valuation = { applyInvoiceDifference: record('applyInvoiceDifference') };
  const deliveryCosts = { applyClearing: jest.fn() };
  const importLanding = { settleCosts: jest.fn().mockResolvedValue(new Map()) };
  const service = new SupplierBillingRecostingService(
    costing as unknown as SupplierBillingCostingDomainService,
    quants as unknown as InventoryItemQuantsDomainService,
    valuation as unknown as ItemValuationDomainService,
    deliveryCosts as unknown as PurchaseOrderDeliveryCostsDomainService,
    importLanding as unknown as ImportLandingService,
  );
  return { service, costing, quants, valuation, deliveryCosts, importLanding, calls };
}

describe('SupplierBillingRecostingService', () => {
  it('has the inventory domain write the plan and the invoice record its variances', async () => {
    const { service, quants, costing, valuation } = setup();
    await service.revalue({ id: 'inv-1', status: 'POSTED', documentNumber: 'INV-1' }, 'INR', 'apply');
    expect(quants.removeCostsBySources).toHaveBeenCalledWith('SUPPLIER_BILLING', ['inv-1']);
    expect(quants.revalueQuant).toHaveBeenCalledWith('quant-1', 20n, 10n);
    expect(valuation.applyInvoiceDifference).toHaveBeenCalledWith(
      { inventoryItemId: 'item-1', siteId: 'site-1', sourceType: 'SUPPLIER_BILLING', sourceId: 'inv-1' },
      20n,
      10n,
    );
    expect(costing.recordVariances).toHaveBeenCalledWith(itemPlan.lineVariances);
    expect(costing.planChargeCosting).toHaveBeenCalledWith(expect.anything(), 'INR', 'apply');
  });

  it('settles the import costs it charges and takes them back, keeping what fell on stock already gone', async () => {
    const { service, costing, importLanding } = setup();
    costing.findImportCostCharges.mockResolvedValue([{ lineId: 'line-9', consignmentCostId: 'cost-1', value: 700n }]);
    importLanding.settleCosts.mockResolvedValue(new Map([['cost-1', 30n]]));
    const invoice = { id: 'inv-1', status: 'POSTED' as const, documentNumber: 'INV-1' };
    await service.revalue(invoice, 'INR', 'apply');
    expect(importLanding.settleCosts).toHaveBeenLastCalledWith([{ consignmentCostId: 'cost-1', invoicedValue: 700n }]);
    expect(costing.recordVariances).toHaveBeenLastCalledWith([{ lineId: 'line-9', varianceAmount: 30n }]);
    await service.revalue(invoice, 'INR', 'reverse');
    expect(importLanding.settleCosts).toHaveBeenLastCalledWith([{ consignmentCostId: 'cost-1', invoicedValue: null }]);
  });

  it('reverses a posted invoice before the change and applies it again after', async () => {
    const { service, costing, calls } = setup();
    const change = jest.fn(async () => {
      calls.push('change');
      return 'done';
    });
    await expect(
      service.withPostedCosting({ id: 'inv-1', status: 'POSTED', documentNumber: 'INV-1' }, 'INR', change),
    ).resolves.toBe('done');
    expect(calls[0]).toBe('clearVariances');
    expect(calls.indexOf('change')).toBeGreaterThan(0);
    expect(costing.planItemCosting.mock.calls.map((call) => call[2])).toEqual(['reverse', 'apply']);
  });

  it('marks what goods receipts took of delivery costs settled, and takes it back on reversal', async () => {
    const { service, deliveryCosts } = setup();
    const invoice = { id: 'inv-1', status: 'POSTED' as const, documentNumber: 'INV-1' };
    await service.revalue(invoice, 'INR', 'apply');
    await service.revalue(invoice, 'INR', 'reverse');
    expect(deliveryCosts.applyClearing.mock.calls).toEqual([
      [[{ receiptId: 'receipt-1', quantity: 5 }], 'apply'],
      [[{ receiptId: 'receipt-1', quantity: 5 }], 'reverse'],
    ]);
  });

  it('runs the change alone on a draft', async () => {
    const { service, costing } = setup();
    await service.withPostedCosting({ id: 'inv-1', status: 'DRAFT', documentNumber: 'INV-1' }, 'INR', async () => 1);
    expect(costing.planItemCosting).not.toHaveBeenCalled();
  });
});
