import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { CostCategoryValues, CostDistributionMethodValues, DeliveryCostCalculationValues } from '@/db/schema';
import type {
  OrderDeliveryCost,
  PurchaseOrderDeliveryCostsDomainRepository,
  SupplierTerm,
} from '../repositories/purchase-order-delivery-costs.repository';
import {
  type DeliveryCostEditableOrder,
  PurchaseOrderDeliveryCostsDomainService,
} from './purchase-order-delivery-costs.service';

const order = {
  id: 'po-1',
  poNumber: 'PO-1',
  supplierId: 'supplier-1',
  purchasingOrganizationId: 'porg-1',
  currencyCode: 'INR',
  exchangeRate: { fromUnits: 1, toUnits: 1 },
  orderDate: '2026-12-27',
  supplyingSiteId: null,
};

const lines = [
  { id: 'line-a', inventoryItemId: 'item-a', totalPrice: 60_000n, primaryUomQty: 100, freePrimaryQty: 0 },
  { id: 'line-b', inventoryItemId: 'item-b', totalPrice: 40_000n, primaryUomQty: 290, freePrimaryQty: 10 },
];

function cost(overrides: Partial<OrderDeliveryCost>): OrderDeliveryCost {
  return {
    id: 'cost-1',
    purchaseOrderId: 'po-1',
    purchaseOrderItemId: null,
    supplierDeliveryCostId: null,
    category: CostCategoryValues.FREIGHT,
    calculation: DeliveryCostCalculationValues.FIXED,
    wholeOrder: false,
    distribution: null,
    amount: null,
    percent: null,
    uomId: null,
    payeeSupplierId: 'supplier-1',
    isChanged: true,
    value: 0n,
    term: null,
    ...overrides,
  } as OrderDeliveryCost;
}

function repositoryWith(overrides: Partial<Record<keyof PurchaseOrderDeliveryCostsDomainRepository, jest.Mock>>) {
  return {
    findOrder: jest.fn().mockResolvedValue(order),
    findLineIdsWithoutTerms: jest.fn().mockResolvedValue([]),
    findItemTerms: jest.fn().mockResolvedValue([]),
    findSupplierTerms: jest.fn().mockResolvedValue([]),
    findCosts: jest.fn().mockResolvedValue([]),
    findLines: jest.fn().mockResolvedValue(lines),
    findUnitSizes: jest.fn().mockResolvedValue([]),
    createMany: jest.fn(),
    markTermsCopied: jest.fn(),
    update: jest.fn(),
    replaceShares: jest.fn(),
    createReceipts: jest.fn(),
    ...overrides,
  };
}

function serviceWith(repository: ReturnType<typeof repositoryWith>) {
  return new PurchaseOrderDeliveryCostsDomainService(
    repository as unknown as PurchaseOrderDeliveryCostsDomainRepository,
  );
}

beforeAll(() => Logger.overrideLogger(false));

describe('PurchaseOrderDeliveryCostsDomainService', () => {
  it('copies the supplier terms onto a new order, paid to the supplier unless the term names another', async () => {
    const term = {
      id: 'term-1',
      category: CostCategoryValues.FREIGHT,
      calculation: DeliveryCostCalculationValues.PERCENT,
      wholeOrder: false,
      distribution: null,
      amount: null,
      percent: 2,
      uomId: null,
      payeeSupplierId: 'carrier-1',
      scales: [],
    } as unknown as SupplierTerm;
    const repository = repositoryWith({ findSupplierTerms: jest.fn().mockResolvedValue([term]) });
    await serviceWith(repository).copySupplierTerms('po-1');
    expect(repository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        purchaseOrderId: 'po-1',
        purchaseOrderItemId: null,
        supplierDeliveryCostId: 'term-1',
        payeeSupplierId: 'carrier-1',
        isChanged: false,
      }),
    ]);
  });

  it('takes nothing from supplier terms on an order to one of our own sites', async () => {
    const repository = repositoryWith({
      findOrder: jest.fn().mockResolvedValue({ ...order, supplyingSiteId: 'site-9' }),
    });
    const service = serviceWith(repository);
    await service.copySupplierTerms('po-1');
    await service.sync('po-1');
    expect(repository.findSupplierTerms).not.toHaveBeenCalled();
    expect(repository.replaceShares).not.toHaveBeenCalled();
  });

  it('shares a whole-order amount over the lines and keeps a line with its own cost out of the order one', async () => {
    const wholeOrder = cost({
      id: 'cost-order',
      wholeOrder: true,
      distribution: CostDistributionMethodValues.BY_VALUE,
      amount: 1_000n,
    });
    const perLine = cost({ id: 'cost-percent', calculation: DeliveryCostCalculationValues.PERCENT, percent: 5 });
    const ownLine = cost({
      id: 'cost-line-b',
      purchaseOrderItemId: 'line-b',
      calculation: DeliveryCostCalculationValues.PERCENT,
      percent: 10,
    });
    const repository = repositoryWith({ findCosts: jest.fn().mockResolvedValue([wholeOrder, perLine, ownLine]) });
    await serviceWith(repository).sync('po-1');

    const [, shares] = repository.replaceShares.mock.calls[0];
    expect(shares).toEqual([
      expect.objectContaining({ deliveryCostId: 'cost-order', purchaseOrderItemId: 'line-a', value: 600n }),
      expect.objectContaining({ deliveryCostId: 'cost-order', purchaseOrderItemId: 'line-b', value: 400n }),
      expect.objectContaining({ deliveryCostId: 'cost-percent', purchaseOrderItemId: 'line-a', value: 3_000n }),
      expect.objectContaining({ deliveryCostId: 'cost-line-b', purchaseOrderItemId: 'line-b', value: 4_000n }),
    ]);
    expect(repository.update).toHaveBeenCalledWith('cost-order', expect.objectContaining({ value: 1_000n }));
    expect(repository.update).toHaveBeenCalledWith('cost-percent', expect.objectContaining({ value: 3_000n }));
  });

  it('follows the supplier term and its breaks until the cost is changed on the order', async () => {
    const term = {
      wholeOrder: false,
      distribution: null,
      amount: 500n,
      percent: null,
      uomId: 'kg',
      scales: [{ from: '100', rate: '400' }],
    } as unknown as SupplierTerm;
    const followed = cost({
      calculation: DeliveryCostCalculationValues.PER_QUANTITY,
      amount: 900n,
      uomId: 'kg',
      isChanged: false,
      term,
    });
    const sizes = [
      { lineId: 'line-a', uomId: 'kg', stockUnitsPerUnit: '2' },
      { lineId: 'line-b', uomId: 'kg', stockUnitsPerUnit: null },
    ];
    const repository = repositoryWith({
      findCosts: jest.fn().mockResolvedValue([followed]),
      findUnitSizes: jest.fn().mockResolvedValue(sizes),
    });
    await serviceWith(repository).sync('po-1');
    expect(repository.replaceShares.mock.calls[0][1]).toEqual([
      expect.objectContaining({ purchaseOrderItemId: 'line-a', basisQuantity: '50.000', value: 25_000n }),
      expect.objectContaining({ purchaseOrderItemId: 'line-b', basisQuantity: null, value: 0n }),
    ]);
    expect(repository.update).toHaveBeenCalledWith('cost-1', expect.objectContaining({ amount: 500n }));

    repository.findCosts.mockResolvedValue([{ ...followed, isChanged: true }]);
    await serviceWith(repository).sync('po-1');
    expect(repository.replaceShares.mock.calls[1][1][0]).toEqual(expect.objectContaining({ value: 45_000n }));
  });

  it('gives lines new to the order the costs agreed for their items, once', async () => {
    const term = {
      id: 'term-item',
      category: CostCategoryValues.CUSTOMS,
      calculation: DeliveryCostCalculationValues.PERCENT,
      wholeOrder: false,
      distribution: null,
      amount: null,
      percent: 7.5,
      uomId: null,
      payeeSupplierId: null,
      scales: [],
    } as unknown as SupplierTerm;
    const repository = repositoryWith({
      findLineIdsWithoutTerms: jest.fn().mockResolvedValue(['line-a', 'line-b']),
      findItemTerms: jest.fn().mockResolvedValue([{ lineId: 'line-a', term }]),
    });
    await serviceWith(repository).sync('po-1');
    expect(repository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ purchaseOrderItemId: 'line-a', category: 'CUSTOMS', payeeSupplierId: 'supplier-1' }),
    ]);
    expect(repository.markTermsCopied).toHaveBeenCalledWith(['line-a', 'line-b']);
  });

  it('takes a receipt share in proportion to what the line received, in the legal entity currency', async () => {
    const share = {
      itemDeliveryCostId: 'share-1',
      purchaseOrderItemId: 'line-a',
      purchaseOrderId: 'po-1',
      category: CostCategoryValues.FREIGHT,
      payeeSupplierId: 'carrier-1',
      value: 1_000n,
      currencyCode: 'USD',
      exchangeRate: { fromUnits: 1, toUnits: 80 },
      primaryUomQty: 100,
      freePrimaryQty: 0,
      receivedPrimaryQty: 0,
    };
    const repository = repositoryWith({ findReceivableShares: jest.fn().mockResolvedValue([share]) });
    const received = await serviceWith(repository).accrueReceipt(
      [
        { goodsReceiptItemId: 'gri-1', purchaseOrderItemId: 'line-a', acceptedPrimaryQty: 30 },
        { goodsReceiptItemId: 'gri-2', purchaseOrderItemId: 'line-a', acceptedPrimaryQty: 70 },
      ],
      'INR',
    );
    expect(received).toEqual([
      { goodsReceiptItemId: 'gri-1', category: 'FREIGHT', stockValue: 24_000n },
      { goodsReceiptItemId: 'gri-2', category: 'FREIGHT', stockValue: 56_000n },
    ]);
    expect(repository.createReceipts.mock.calls[0][0]).toEqual([
      expect.objectContaining({ goodsReceiptItemId: 'gri-1', value: 300n, payeeSupplierId: 'carrier-1', quantity: 30 }),
      expect.objectContaining({ goodsReceiptItemId: 'gri-2', value: 700n, quantity: 70 }),
    ]);
  });

  it('locks delivery costs once a receipt is posted and refuses them on an order to our own site', async () => {
    const service = serviceWith(repositoryWith({}));
    const po: DeliveryCostEditableOrder = {
      id: 'po-1',
      poNumber: 'PO-1',
      status: 'DRAFT',
      supplierId: 'supplier-1',
      supplyingSiteId: null,
      currencyCode: 'INR',
      hasPostedGoodsReceipt: true,
    };
    await expect(service.remove(po, 'cost-1')).rejects.toMatchObject({ message: expect.anything() });
    await expect(
      service.remove({ ...po, hasPostedGoodsReceipt: false, supplyingSiteId: 'site-9' }, 'cost-1'),
    ).rejects.toBeDefined();
  });
});
