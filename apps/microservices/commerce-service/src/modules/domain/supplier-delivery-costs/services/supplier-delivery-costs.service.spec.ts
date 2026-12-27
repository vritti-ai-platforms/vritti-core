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
    findOrderCurrencies: jest.fn().mockResolvedValue(['INR']),
    isItemOfSupplier: jest.fn().mockResolvedValue(true),
    unitExists: jest.fn().mockResolvedValue(true),
    findOverlapping: jest.fn().mockResolvedValue([]),
    endOn: jest.fn(),
    create: jest.fn().mockResolvedValue({ id: 'cost-1', purchasingOrganizationId: 'porg-1' }),
    replaceScales: jest.fn(),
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
    stockUnitsPerCostUnit: null,
    ...overrides,
  } as ItemDeliveryCostTerm;
}

beforeAll(() => Logger.overrideLogger(false));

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

  it('refuses a currency the supplier is not ordered in, and a percentage without a percent', async () => {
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

  it("adds the line's freight and customs to the unit price and names a whole-order amount apart", async () => {
    const { service } = setup({
      findTermsForItem: jest.fn().mockResolvedValue([
        term({ id: 'pct', percent: 5 }),
        term({
          id: 'per-kg',
          category: CostCategoryValues.CUSTOMS,
          calculation: DeliveryCostCalculationValues.PER_QUANTITY,
          amount: 200n,
          uomId: 'kg',
          stockUnitsPerCostUnit: '100',
        }),
        term({ id: 'order', calculation: DeliveryCostCalculationValues.FIXED, wholeOrder: true, amount: 50_000n }),
      ]),
    });
    const cost = (await service.findForPicker(filter, prices)).get('supplier-1');
    expect(cost).toEqual({
      lineCost: { currency: 'INR', value: '14.00' },
      unitCost: { currency: 'INR', value: '0.70' },
      landedUnitPrice: { currency: 'INR', value: '10.70' },
      wholeOrderCost: { currency: 'INR', value: '500.00' },
      hasUncountedCost: false,
    });
  });

  it("takes the item's own cost over the supplier's, skips another currency and flags a unit it cannot count", async () => {
    const { service } = setup({
      findTermsForItem: jest.fn().mockResolvedValue([
        term({ id: 'supplier-wide', percent: 5 }),
        term({ id: 'own', supplierItemId: 'supplier-item-1', percent: 2 }),
        term({ id: 'usd', category: CostCategoryValues.CUSTOMS, percent: 50, currencyCode: 'USD' }),
        term({
          id: 'per-litre',
          category: CostCategoryValues.CUSTOMS,
          calculation: DeliveryCostCalculationValues.PER_QUANTITY,
          amount: 200n,
          uomId: 'litre',
          stockUnitsPerCostUnit: null,
        }),
      ]),
    });
    const cost = (await service.findForPicker(filter, prices)).get('supplier-1');
    expect(cost).toMatchObject({
      lineCost: { currency: 'INR', value: '4.00' },
      hasUncountedCost: true,
      wholeOrderCost: null,
    });
  });
});
