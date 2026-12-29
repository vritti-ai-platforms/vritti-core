import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { CostCategoryValues, DeliveryCostCalculationValues } from '@/db/schema';
import type { AddSupplierDeliveryCostDto } from '../dto/request/add-supplier-delivery-cost.dto';
import type {
  ItemDeliveryCostTerm,
  SupplierDeliveryCostsDomainRepository,
} from '../repositories/supplier-delivery-costs.repository';
import { SupplierDeliveryCostsDomainService } from './supplier-delivery-costs.service';

function setup(overrides: Partial<Record<keyof SupplierDeliveryCostsDomainRepository, jest.Mock>> = {}) {
  const repository = {
    ordersFrom: jest.fn().mockResolvedValue(true),
    isItemOfSupplier: jest.fn().mockResolvedValue(true),
    findCostUnit: jest.fn().mockResolvedValue({ symbol: 'kg', decimals: 3, measure: null }),
    findOverlapping: jest.fn().mockResolvedValue([]),
    endOn: jest.fn(),
    create: jest.fn().mockResolvedValue({ id: 'cost-1', purchasingOrganizationId: 'porg-1' }),
    replaceScales: jest.fn(),
    isBiller: jest.fn().mockResolvedValue(true),
    findById: jest.fn(),
    update: jest.fn(),
    findTermsForItem: jest.fn().mockResolvedValue([]),
    ...overrides,
  };
  const service = new SupplierDeliveryCostsDomainService(
    repository as unknown as SupplierDeliveryCostsDomainRepository,
  );
  return { service, repository };
}

const freight: AddSupplierDeliveryCostDto = {
  supplierId: 'supplier-1',
  category: CostCategoryValues.FREIGHT,
  calculation: DeliveryCostCalculationValues.PER_QUANTITY,
  amount: { currency: 'INR', value: '12.50' },
  uomId: 'kg',
  currencyCode: 'INR',
  validFrom: '2027-01-01',
  scales: [
    { fromQuantity: 500, amount: { currency: 'INR', value: '10.00' } },
    { fromQuantity: 100, amount: { currency: 'INR', value: '11.00' } },
  ],
};

function term(overrides: Partial<ItemDeliveryCostTerm>): ItemDeliveryCostTerm {
  return {
    id: 'term-1',
    supplierId: 'supplier-1',
    supplierItemId: null,
    category: CostCategoryValues.FREIGHT,
    calculation: DeliveryCostCalculationValues.PERCENT,
    wholeOrder: false,
    distribution: null,
    amount: null,
    percent: null,
    uomId: null,
    currencyCode: 'INR',
    scales: [],
    stockUnitsPerLineUnit: '10',
    costUnit: null,
    figures: {
      weight: null,
      netWeight: null,
      volume: null,
      packWeight: null,
      packVolume: null,
      stockUnitsPerPack: '10',
    },
    supplierCurrencyCode: 'INR',
    ...overrides,
  } as ItemDeliveryCostTerm;
}

beforeAll(() => Logger.overrideLogger(false));

describe('SupplierDeliveryCostsDomainService billing', () => {
  it('takes another company only when it is marked for the cost, and changes nothing otherwise', async () => {
    const { service, repository } = setup({ isBiller: jest.fn().mockResolvedValue(false) });
    await expect(service.create({ ...freight, payeeSupplierId: 'other-1' }, 'porg-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Not a Carrier',
        errors: [{ field: 'payeeSupplierId', message: 'Not marked as a carrier' }],
      }),
    });
    expect(repository.isBiller).toHaveBeenCalledWith('other-1', 'FREIGHT');
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.endOn).not.toHaveBeenCalled();
  });

  it('keeps the supplier of the goods and whoever billed it before without checking them', async () => {
    const existing = {
      id: 'cost-1',
      supplierId: 'supplier-1',
      supplierItemId: null,
      category: CostCategoryValues.CUSTOMS,
      calculation: freight.calculation,
      currencyCode: 'INR',
      payeeSupplierId: 'agent-1',
      validFrom: '2027-01-01',
      validTo: null,
    };
    const { service, repository } = setup({
      isBiller: jest.fn().mockResolvedValue(false),
      findById: jest.fn().mockResolvedValue(existing),
    });
    const change = { ...freight, id: 'cost-1' };
    await service.update({ ...change, payeeSupplierId: 'agent-1' });
    expect(repository.update).toHaveBeenLastCalledWith(
      'cost-1',
      expect.objectContaining({ payeeSupplierId: 'agent-1' }),
    );
    await service.update({ ...change, payeeSupplierId: 'supplier-1' });
    expect(repository.update).toHaveBeenLastCalledWith('cost-1', expect.objectContaining({ payeeSupplierId: null }));
    expect(repository.isBiller).not.toHaveBeenCalled();
    await expect(service.update({ ...change, payeeSupplierId: 'other-1' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not a Customs Agent' }),
    });
  });
});

describe('SupplierDeliveryCostsDomainService.create', () => {
  it('stores the cost with its breaks lowest first and ends the same cost already running the day before', async () => {
    const { service, repository } = setup({
      findOverlapping: jest.fn().mockResolvedValue([{ id: 'older', validFrom: '2026-06-01' }]),
    });
    await service.create(freight, 'porg-1');
    expect(repository.endOn).toHaveBeenCalledWith('older', '2026-12-31');
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 1250n,
        uomId: 'kg',
        wholeOrder: false,
        distribution: null,
        payeeSupplierId: null,
      }),
    );
    expect(repository.replaceScales.mock.calls[0][1]).toEqual([
      expect.objectContaining({ fromQuantity: '100.000', fromValue: null, amount: 1100n, percent: null }),
      expect.objectContaining({ fromQuantity: '500.000', amount: 1000n }),
    ]);
  });

  it('refuses a cost while the same one starts on or after it', async () => {
    const { service } = setup({
      findOverlapping: jest.fn().mockResolvedValue([{ id: 'later', validFrom: '2027-03-01' }]),
    });
    await expect(service.create(freight, 'porg-1')).rejects.toMatchObject({ status: 409 });
  });

  it("refuses an amount in another currency than the cost's, and a percentage without a percent", async () => {
    await expect(setup().service.create({ ...freight, currencyCode: 'USD' }, 'porg-1')).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      setup().service.create(
        { ...freight, calculation: DeliveryCostCalculationValues.PERCENT, scales: [], amount: undefined },
        'porg-1',
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('charges a whole-order amount by value unless told otherwise, never for one item', async () => {
    const { service, repository } = setup();
    const fixed = { ...freight, calculation: DeliveryCostCalculationValues.FIXED, uomId: undefined, scales: [] };
    await service.create({ ...fixed, wholeOrder: true }, 'porg-1');
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ wholeOrder: true, distribution: 'BY_VALUE' }),
    );
    await expect(
      service.create({ ...fixed, wholeOrder: true, supplierItemId: 'supplier-item-1' }, 'porg-1'),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('SupplierDeliveryCostsDomainService.findForPicker', () => {
  const filter = {
    purchasingOrgId: 'porg-1',
    inventoryItemId: 'item-1',
    uomId: 'strip',
    onDate: '2027-01-05',
    quantity: 20,
  };
  const prices = new Map([['supplier-1', { unitPrice: 1000n, currencyCode: 'INR' }]]);
  const noRates = jest.fn().mockResolvedValue(null);
  const sameCurrency = (from: string, to: string) =>
    from === to ? Promise.resolve({ fromUnits: 1, toUnits: 1 }) : noRates(from, to);

  it("adds the line's freight, insurance and customs to the unit price and names a whole-order amount apart", async () => {
    const { service } = setup({
      findTermsForItem: jest.fn().mockResolvedValue([
        term({ id: 'pct', percent: 5 }),
        term({
          id: 'per-kg',
          category: CostCategoryValues.CUSTOMS,
          calculation: DeliveryCostCalculationValues.PER_QUANTITY,
          amount: 200n,
          uomId: 'kg',
          costUnit: { stockUnitsPerUnit: '100', measure: null, baseUomQty: 1, uomQty: 1 },
        }),
        term({ id: 'order', calculation: DeliveryCostCalculationValues.FIXED, wholeOrder: true, amount: 50_000n }),
      ]),
    });
    const cost = (await service.findForPicker(filter, prices, sameCurrency)).get('supplier-1');
    expect(cost).toEqual({
      lineCost: { currency: 'INR', value: '14.00' },
      unitCost: { currency: 'INR', value: '0.70' },
      landedUnitPrice: { currency: 'INR', value: '10.70' },
      wholeOrderCost: { currency: 'INR', value: '500.00' },
      hasUncountedCost: false,
      unratedCurrencyCodes: [],
    });
  });

  it("takes the item's own cost over the supplier's, names a currency with no rate and flags a unit it cannot count", async () => {
    const { service } = setup({
      findTermsForItem: jest.fn().mockResolvedValue([
        term({ id: 'supplier-wide', percent: 5 }),
        term({ id: 'own', supplierItemId: 'supplier-item-1', percent: 2 }),
        term({
          id: 'usd',
          category: CostCategoryValues.CUSTOMS,
          calculation: DeliveryCostCalculationValues.FIXED,
          amount: 5_000n,
          currencyCode: 'USD',
        }),
        term({
          id: 'per-litre',
          category: CostCategoryValues.CUSTOMS,
          calculation: DeliveryCostCalculationValues.PER_QUANTITY,
          amount: 200n,
          uomId: 'litre',
          costUnit: { stockUnitsPerUnit: null, measure: null, baseUomQty: 1, uomQty: 1 },
        }),
      ]),
    });
    const cost = (await service.findForPicker(filter, prices, sameCurrency)).get('supplier-1');
    expect(cost).toMatchObject({
      lineCost: { currency: 'INR', value: '4.00' },
      hasUncountedCost: true,
      wholeOrderCost: null,
      unratedCurrencyCodes: ['USD'],
    });
  });

  it('adds a cost agreed in another currency at the rate given for it', async () => {
    const { service } = setup({
      findTermsForItem: jest.fn().mockResolvedValue([
        term({
          id: 'usd',
          category: CostCategoryValues.CUSTOMS,
          calculation: DeliveryCostCalculationValues.FIXED,
          amount: 100n,
          currencyCode: 'USD',
        }),
      ]),
    });
    const usdAt = jest.fn().mockResolvedValue({ fromUnits: 4, toUnits: 333 });
    const cost = (await service.findForPicker(filter, prices, usdAt)).get('supplier-1');
    expect(usdAt).toHaveBeenCalledWith('USD', 'INR');
    expect(cost).toMatchObject({ lineCost: { currency: 'INR', value: '83.25' }, unratedCurrencyCodes: [] });
  });
});
