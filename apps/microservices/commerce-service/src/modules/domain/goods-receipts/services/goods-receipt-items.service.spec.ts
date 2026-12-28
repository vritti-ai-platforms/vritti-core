import 'reflect-metadata';
import type {
  GoodsReceiptItemRow,
  GoodsReceiptItemsDomainRepository,
} from '../repositories/goods-receipt-items.repository';
import { GoodsReceiptItemsDomainService } from './goods-receipt-items.service';

function item(overrides: Partial<GoodsReceiptItemRow>): GoodsReceiptItemRow {
  return {
    id: 'item-1',
    receivedDate: '2027-01-10T08:00:00.000Z',
    receivedQty: 100,
    rejectedQuantity: 0,
    receivedPrimaryQty: 100,
    rejectedPrimaryQty: 0,
    writtenOffPrimaryQty: 0,
    weighedPrimaryQty: null,
    orderedInPieces: false,
    poPrimaryUomQty: 100,
    poFreePrimaryQty: 0,
    poTotalPrice: 10_000n,
    poCurrencyCode: 'USD',
    poExchangeRate: { fromUnits: 1, toUnits: 80 },
    poExchangeRateFixed: false,
    exchangeRate: null,
    orderedQty: 100,
    poContentUnitPrice: null,
    contentQty: null,
    ...overrides,
  } as GoodsReceiptItemRow;
}

function serviceWith(items: GoodsReceiptItemRow[]) {
  const repository = { findByReceiptId: jest.fn().mockResolvedValue(items) };
  return new GoodsReceiptItemsDomainService(repository as unknown as GoodsReceiptItemsDomainRepository);
}

describe('GoodsReceiptItemsDomainService.findProvisionalCosts', () => {
  const dayRate = () => ({ fromUnits: 4, toUnits: 333 });

  it("values an item at the rate on the day it arrives unless its order's rate is fixed", async () => {
    const service = serviceWith([
      item({ id: 'open' }),
      item({ id: 'fixed', poExchangeRateFixed: true }),
      item({ id: 'own', poCurrencyCode: 'INR', poExchangeRate: { fromUnits: 1, toUnits: 1 } }),
    ]);
    const costs = await service.findProvisionalCosts('gr-1', 'INR', dayRate);
    // 100.00 USD is 8,325.00 INR at 83.25 and 8,000.00 INR at the order's 80
    expect(costs.map((cost) => [cost.item.id, cost.value, cost.exchangeRate])).toEqual([
      ['open', 832_500n, { fromUnits: 4, toUnits: 333 }],
      ['fixed', 800_000n, { fromUnits: 1, toUnits: 80 }],
      ['own', 10_000n, { fromUnits: 1, toUnits: 1 }],
    ]);
    expect(await service.findReceiptDayCurrencies('gr-1', 'INR')).toEqual(['USD']);
  });

  it('keeps the rate a posted item was valued at and refuses a receipt with no rate on its day', async () => {
    const posted = serviceWith([item({ exchangeRate: { fromUnits: 1, toUnits: 82 } })]);
    const [cost] = await posted.findProvisionalCosts('gr-1', 'INR', dayRate);
    expect(cost.value).toBe(820_000n);

    await expect(serviceWith([item({})]).findProvisionalCosts('gr-1', 'INR', () => undefined)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'No Exchange Rate' }),
    });
  });

  it('values an item priced by its content by what the lots received hold', async () => {
    const milk = item({
      receivedQty: 1000,
      receivedPrimaryQty: 1000,
      orderedQty: 1000,
      poPrimaryUomQty: 1000,
      poTotalPrice: 3_040_000n,
      poCurrencyCode: 'INR',
      poExchangeRate: { fromUnits: 1, toUnits: 1 },
      poContentUnitPrice: 80_000n,
    });
    // 42 kg of fat came instead of the usual 38, at 800.00 a kilogram; a lot not put away yet costs what was ordered
    const service = serviceWith([{ ...milk, contentQty: 42 }, milk]);
    const costs = await service.findProvisionalCosts('gr-1', 'INR', dayRate);
    expect(costs.map((cost) => [cost.value, cost.unitCost])).toEqual([
      [3_360_000n, 3_360n],
      [3_040_000n, 3_040n],
    ]);
  });

  it('values wheels ordered by the piece at what the order says, whatever they weigh', async () => {
    const wheels = item({
      receivedQty: 10,
      receivedPrimaryQty: 103,
      weighedPrimaryQty: 82.537,
      orderedInPieces: true,
      orderedQty: 10,
      poPrimaryUomQty: 103,
      poTotalPrice: 6_180_000n,
      poCurrencyCode: 'INR',
      poExchangeRate: { fromUnits: 1, toUnits: 1 },
    });
    const [byPiece] = await serviceWith([wheels]).findProvisionalCosts('gr-1', 'INR', dayRate);
    expect(byPiece).toMatchObject({ value: 6_180_000n, acceptedPrimaryQty: 82.537, unitCost: 74_876n });
  });

  it('values wheels ordered by weight at what they weigh', async () => {
    const wheels = item({
      receivedQty: 82.537,
      receivedPrimaryQty: 82.537,
      weighedPrimaryQty: 82.537,
      orderedQty: 103,
      poPrimaryUomQty: 103,
      poTotalPrice: 6_180_000n,
      poCurrencyCode: 'INR',
      poExchangeRate: { fromUnits: 1, toUnits: 1 },
    });
    const [byWeight] = await serviceWith([wheels]).findProvisionalCosts('gr-1', 'INR', dayRate);
    expect(byWeight).toMatchObject({ value: 4_952_220n, unitCost: 60_000n });
  });
});
