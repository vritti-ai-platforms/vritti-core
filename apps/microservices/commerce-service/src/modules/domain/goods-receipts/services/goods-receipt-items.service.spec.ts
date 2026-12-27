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
    poPrimaryUomQty: 100,
    poFreePrimaryQty: 0,
    poTotalPrice: 10_000n,
    poCurrencyCode: 'USD',
    poExchangeRate: { fromUnits: 1, toUnits: 80 },
    poExchangeRateFixed: false,
    exchangeRate: null,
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
});
