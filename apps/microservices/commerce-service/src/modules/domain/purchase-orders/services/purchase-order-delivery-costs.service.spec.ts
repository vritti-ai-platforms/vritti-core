import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import {
  CostCategoryValues,
  CostDistributionMethodValues,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
} from '@/db/schema';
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
  conversionRates: {},
  orderDate: '2026-12-27',
  supplyingSiteId: null,
  supplierCurrencyCode: 'INR',
};

// A unit that neither weighs nor fills
const plainUnit = { measure: null, baseUomQty: 1, uomQty: 1 };
const noFigures = {
  weight: null,
  netWeight: null,
  volume: null,
  packWeight: null,
  packVolume: null,
  stockUnitsPerPack: '1',
};

const lines = [
  { ...noFigures, id: 'line-a', inventoryItemId: 'item-a', totalPrice: 60_000n, primaryUomQty: 100, freePrimaryQty: 0 },
  {
    ...noFigures,
    id: 'line-b',
    inventoryItemId: 'item-b',
    totalPrice: 40_000n,
    primaryUomQty: 290,
    freePrimaryQty: 10,
  },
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
    amountCurrencyCode: null,
    isRatePending: false,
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
    findCostUnits: jest.fn().mockResolvedValue([]),
    findUncountedLines: jest.fn().mockResolvedValue([]),
    createMany: jest.fn(),
    markTermsCopied: jest.fn(),
    update: jest.fn(),
    replaceShares: jest.fn(),
    createReceipts: jest.fn(),
    findPurchasingRates: jest.fn().mockResolvedValue(undefined),
    setConversionRates: jest.fn(),
    isBiller: jest.fn().mockResolvedValue(true),
    findReceipt: jest.fn(),
    setReceiptPayee: jest.fn(),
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
      currencyCode: 'INR',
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
      currencyCode: 'INR',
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
      { ...plainUnit, lineId: 'line-a', uomId: 'kg', stockUnitsPerUnit: '2' },
      { ...plainUnit, lineId: 'line-b', uomId: 'kg', stockUnitsPerUnit: null },
    ];
    const repository = repositoryWith({
      findCosts: jest.fn().mockResolvedValue([followed]),
      findCostUnits: jest.fn().mockResolvedValue(sizes),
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

  describe('a cost by weight on an item without one', () => {
    const uncounted = {
      deliveryCostId: 'cost-1',
      purchaseOrderItemId: 'line-b',
      inventoryItemId: 'item-b',
      itemName: 'Cough Syrup',
      calculation: DeliveryCostCalculationValues.PER_GROSS_WEIGHT,
      uomId: 'kg',
      uomSymbol: 'kg',
    };
    const kg = { stockUnitsPerUnit: null, measure: 'WEIGHT', baseUomQty: 1, uomQty: 1, lineId: 'line-b', uomId: 'kg' };

    it('stops the order naming the item, once per item', async () => {
      const repository = repositoryWith({
        findUncountedLines: jest.fn().mockResolvedValue([uncounted, { ...uncounted, purchaseOrderItemId: 'line-c' }]),
      });
      await expect(
        serviceWith(repository).requireWorkedOut({ id: 'po-1', poNumber: 'PO-1' }, 'Cannot Send'),
      ).rejects.toMatchObject({
        response: {
          label: 'Cannot Send',
          errors: [{ field: 'deliveryCosts', message: 'Cough Syrup has no weight' }],
        },
      });
    });

    it('works the cost out first when the item has been weighed since', async () => {
      const findUncountedLines = jest.fn().mockResolvedValueOnce([uncounted]).mockResolvedValueOnce([]);
      const repository = repositoryWith({ findUncountedLines });
      await serviceWith(repository).requireWorkedOut({ id: 'po-1', poNumber: 'PO-1' }, 'Cannot Send');
      expect(repository.findCosts).toHaveBeenCalledWith('po-1');
    });

    it('shows its amount and the totals as not known, and says when only working out again is left', async () => {
      const view = { ...cost({ value: 0n }), itemName: null, uomSymbol: 'kg', payeeSupplierName: 'Supplier' };
      const repository = repositoryWith({
        findCostViews: jest.fn().mockResolvedValue([view]),
        findShareViews: jest.fn().mockResolvedValue([
          {
            deliveryCostId: 'cost-1',
            purchaseOrderItemId: 'line-a',
            itemName: 'Tablet',
            basisQuantity: '1',
            value: 9n,
          },
          {
            deliveryCostId: 'cost-1',
            purchaseOrderItemId: 'line-b',
            itemName: 'Cough Syrup',
            basisQuantity: null,
            value: 0n,
          },
        ]),
        findReceiptViews: jest.fn().mockResolvedValue([]),
        findUncountedLines: jest.fn().mockResolvedValue([uncounted]),
        findCostUnits: jest.fn().mockResolvedValue([kg]),
      });
      const po = { id: 'po-1', totalAmount: 100_000n, currencyCode: 'INR' };
      const shown = await serviceWith(repository).findForOrder(po);
      expect(shown).toMatchObject({ freightAmount: null, totalAmount: null, customsAmount: { currency: 'INR' } });
      expect(shown.costs[0].value).toBeNull();
      expect(shown.costs[0].lines.map((line) => line.value === null)).toEqual([false, true]);
      expect(shown.missing).toEqual([
        { inventoryItemId: 'item-b', itemName: 'Cough Syrup', basis: 'WEIGHT', uomSymbol: null, isNowKnown: false },
      ]);

      repository.findLines.mockResolvedValue([lines[0], { ...lines[1], weight: 110 }]);
      const weighed = await serviceWith(repository).findForOrder(po);
      expect(weighed.missing[0].isNowKnown).toBe(true);
    });
  });

  it('converts a cost agreed in another currency at the rate the order keeps, else the purchasing rate, which it keeps', async () => {
    const customs = {
      id: 'term-usd',
      category: CostCategoryValues.CUSTOMS,
      calculation: DeliveryCostCalculationValues.FIXED,
      wholeOrder: true,
      distribution: CostDistributionMethodValues.BY_VALUE,
      amount: 1_000n,
      percent: null,
      uomId: null,
      currencyCode: 'USD',
      scales: [{ from: '2000', rate: '500' }],
    } as unknown as SupplierTerm;
    const followed = cost({
      category: CostCategoryValues.CUSTOMS,
      wholeOrder: true,
      distribution: CostDistributionMethodValues.BY_VALUE,
      amount: 1_000n,
      isChanged: false,
      amountCurrencyCode: 'USD',
      term: customs,
    });
    const repository = repositoryWith({
      findCosts: jest.fn().mockResolvedValue([followed]),
      findPurchasingRates: jest.fn().mockResolvedValue({
        rule: { twoWay: true, referenceCurrencyCode: null },
        entries: [{ fromCurrencyCode: 'INR', toCurrencyCode: 'USD', fromUnits: 333, toUnits: 4 }],
      }),
    });
    await serviceWith(repository).sync('po-1');
    expect(repository.findPurchasingRates).toHaveBeenCalledWith(['USD', 'INR'], '2026-12-27');
    expect(repository.setConversionRates).toHaveBeenCalledWith('po-1', { USD: { fromUnits: 4, toUnits: 333 } });
    // The goods come to 1,000.00 INR, below the break at 20.00 USD = 1,665.00 INR, so the order pays 10.00 USD
    expect(repository.update).toHaveBeenCalledWith(
      'cost-1',
      expect.objectContaining({ amount: 1_000n, isRatePending: false, value: 83_250n }),
    );

    repository.findOrder.mockResolvedValue({ ...order, conversionRates: { USD: { fromUnits: 1, toUnits: 50 } } });
    repository.findPurchasingRates.mockClear();
    await serviceWith(repository).sync('po-1');
    expect(repository.findPurchasingRates).not.toHaveBeenCalled();
    // At 50 INR the break starts at 1,000.00 INR, which the goods reach: 5.00 USD
    expect(repository.update).toHaveBeenLastCalledWith('cost-1', expect.objectContaining({ value: 25_000n }));
  });

  it('charges nothing for a cost with no rate to convert at and says which currency it waits for', async () => {
    const term = {
      wholeOrder: false,
      distribution: null,
      amount: 700n,
      percent: null,
      uomId: null,
      currencyCode: 'EUR',
      scales: [],
    } as unknown as SupplierTerm;
    const waiting = cost({ amount: 700n, isChanged: false, amountCurrencyCode: 'EUR', term });
    const repository = repositoryWith({ findCosts: jest.fn().mockResolvedValue([waiting]) });
    await serviceWith(repository).sync('po-1');
    expect(repository.update).toHaveBeenCalledWith(
      'cost-1',
      expect.objectContaining({ amount: 700n, isRatePending: true, value: 0n }),
    );
    expect(repository.replaceShares).toHaveBeenCalledWith('po-1', []);
    expect(repository.setConversionRates).not.toHaveBeenCalled();
  });

  it('works an amount per quantity out in its own currency before converting, and needs no rate for a plain percentage', async () => {
    // 50 kg at 2.00 INR on an order in USD kept at 83.25: 100.00 INR is 1.20 USD, where 2 cents a kg would give 1.00
    const perKg = cost({
      id: 'per-kg',
      calculation: DeliveryCostCalculationValues.PER_QUANTITY,
      purchaseOrderItemId: 'line-a',
      amount: 200n,
      uomId: 'kg',
      amountCurrencyCode: 'INR',
    });
    const percent = cost({
      id: 'percent',
      calculation: DeliveryCostCalculationValues.PERCENT,
      percent: 5,
      amountCurrencyCode: 'EUR',
    });
    const repository = repositoryWith({
      findOrder: jest
        .fn()
        .mockResolvedValue({ ...order, currencyCode: 'USD', conversionRates: { INR: { fromUnits: 333, toUnits: 4 } } }),
      findCosts: jest.fn().mockResolvedValue([
        { ...perKg, isChanged: false },
        { ...percent, isChanged: false },
      ]),
      findCostUnits: jest
        .fn()
        .mockResolvedValue([{ ...plainUnit, lineId: 'line-a', uomId: 'kg', stockUnitsPerUnit: '2' }]),
    });
    await serviceWith(repository).sync('po-1');
    expect(repository.findPurchasingRates).not.toHaveBeenCalled();
    expect(repository.update).toHaveBeenCalledWith('per-kg', expect.objectContaining({ amount: 200n, value: 120n }));
    expect(repository.update).toHaveBeenCalledWith(
      'percent',
      expect.objectContaining({ isRatePending: false, value: 5_000n }),
    );
  });

  it('charges by weight and volume from what the item weighs and fills, a pack by its own weight', async () => {
    // A kilogram is 1,000 g; a litre 1,000 ml
    const kg = { stockUnitsPerUnit: null, measure: 'WEIGHT', baseUomQty: 1, uomQty: 1 };
    const litre = { stockUnitsPerUnit: null, measure: 'VOLUME', baseUomQty: 1, uomQty: 1 };
    const perUnit = (id: string, calculation: DeliveryCostCalculation, uomId: string) =>
      cost({ id, calculation, amount: 1_000n, uomId, category: id as never });
    const repository = repositoryWith({
      findLines: jest.fn().mockResolvedValue([
        // 100 strips of 12 g (10 g without the foil) and 5 ml, ordered loose
        { ...lines[0], weight: 12, netWeight: 10, volume: 5 },
        // 300 strips ordered in boxes of 10 that weigh 150 g with the box; the item keeps no volume
        { ...lines[1], weight: 12, netWeight: 10, packWeight: 150, stockUnitsPerPack: '10' },
      ]),
      findCosts: jest
        .fn()
        .mockResolvedValue([
          perUnit('gross', DeliveryCostCalculationValues.PER_GROSS_WEIGHT, 'kg'),
          perUnit('net', DeliveryCostCalculationValues.PER_NET_WEIGHT, 'kg'),
          perUnit('volume', DeliveryCostCalculationValues.PER_VOLUME, 'litre'),
        ]),
      findCostUnits: jest.fn().mockResolvedValue(
        ['line-a', 'line-b'].flatMap((lineId) => [
          { ...kg, lineId, uomId: 'kg' },
          { ...litre, lineId, uomId: 'litre' },
        ]),
      ),
    });
    await serviceWith(repository).sync('po-1');
    const shares = repository.replaceShares.mock.calls[0][1].map(
      (share: { deliveryCostId: string; purchaseOrderItemId: string; basisQuantity: string | null; value: bigint }) => [
        share.deliveryCostId,
        share.purchaseOrderItemId,
        share.basisQuantity,
        share.value,
      ],
    );
    expect(shares).toEqual([
      ['gross', 'line-a', '1.200', 1_200n],
      ['gross', 'line-b', '4.500', 4_500n],
      ['net', 'line-a', '1.000', 1_000n],
      ['net', 'line-b', '3.000', 3_000n],
      ['volume', 'line-a', '0.500', 500n],
      ['volume', 'line-b', null, 0n],
    ]);
  });

  it("takes one term of a kind: the order's currency before the supplier's usual one", async () => {
    const termIn = (
      id: string,
      currencyCode: string,
      calculation: DeliveryCostCalculation = DeliveryCostCalculationValues.PERCENT,
    ) =>
      ({
        id,
        category: CostCategoryValues.FREIGHT,
        calculation,
        percent: 2,
        payeeSupplierId: null,
        currencyCode,
        scales: [],
      }) as unknown as SupplierTerm;
    const repository = repositoryWith({
      findOrder: jest.fn().mockResolvedValue({ ...order, supplierCurrencyCode: 'USD' }),
      findSupplierTerms: jest
        .fn()
        .mockResolvedValue([
          termIn('eur', 'EUR'),
          termIn('inr', 'INR'),
          termIn('usd', 'USD'),
          termIn('fixed-eur', 'EUR', DeliveryCostCalculationValues.FIXED),
          termIn('fixed-usd', 'USD', DeliveryCostCalculationValues.FIXED),
        ]),
    });
    await serviceWith(repository).copySupplierTerms('po-1');
    expect(repository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ supplierDeliveryCostId: 'inr', amountCurrencyCode: null }),
      expect.objectContaining({ supplierDeliveryCostId: 'fixed-usd', amountCurrencyCode: 'USD' }),
    ]);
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
      currencyCode: 'INR',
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
      primaryUomQty: 100,
      freePrimaryQty: 0,
      receivedPrimaryQty: 0,
    };
    const rate = { fromUnits: 1, toUnits: 80 };
    const repository = repositoryWith({ findReceivableShares: jest.fn().mockResolvedValue([share]) });
    const received = await serviceWith(repository).accrueReceipt(
      [
        {
          goodsReceiptItemId: 'gri-1',
          purchaseOrderItemId: 'line-a',
          acceptedPrimaryQty: 30,
          exchangeRate: rate,
          borneByConsignment: [],
        },
        {
          goodsReceiptItemId: 'gri-2',
          purchaseOrderItemId: 'line-a',
          acceptedPrimaryQty: 70,
          exchangeRate: rate,
          borneByConsignment: [],
        },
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

    const borne = await serviceWith(repository).accrueReceipt(
      [
        {
          goodsReceiptItemId: 'gri-3',
          purchaseOrderItemId: 'line-a',
          acceptedPrimaryQty: 30,
          exchangeRate: rate,
          borneByConsignment: [CostCategoryValues.FREIGHT],
        },
      ],
      'INR',
    );
    expect(borne).toEqual([]);
  });

  it('lets only the order supplier, whoever bills it already or a supplier marked for it bill a receipt', async () => {
    const receipt = {
      id: 'receipt-1',
      purchaseOrderId: 'po-1',
      payeeSupplierId: 'agent-1',
      clearedQuantity: 0,
      category: CostCategoryValues.CUSTOMS,
    };
    const repository = repositoryWith({
      findReceipt: jest.fn().mockResolvedValue(receipt),
      isBiller: jest.fn().mockResolvedValue(false),
    });
    const service = serviceWith(repository);
    const po = { id: 'po-1', supplierId: 'supplier-1' };
    await service.setReceiptPayee(po, 'receipt-1', 'supplier-1');
    await service.setReceiptPayee(po, 'receipt-1', 'agent-1');
    expect(repository.isBiller).not.toHaveBeenCalled();
    await expect(service.setReceiptPayee(po, 'receipt-1', 'other-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not a Customs Agent' }),
    });
    expect(repository.isBiller).toHaveBeenCalledWith('other-1', 'CUSTOMS');
    expect(repository.setReceiptPayee).toHaveBeenCalledTimes(2);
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
