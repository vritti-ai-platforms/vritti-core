import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { ItemValuationDomainRepository } from '../repositories/item-valuation.repository';
import { ItemValuationDomainService } from './item-valuation.service';

beforeAll(() => Logger.overrideLogger(false));

const source = { inventoryItemId: 'item-1', siteId: 'site-1', sourceType: 'GOODS_RECEIPT', sourceId: 'doc-1' } as const;

// One item at one site whose valuation is kept between calls, as the database keeps it; `shelf.onHand` is what the
// site holds when the service asks
function siteOf(valuedPerBatch: boolean) {
  const siteItem = {
    id: 'site-item-1',
    legalEntityId: 'le-1',
    siteId: 'site-1',
    inventoryItemId: 'item-1',
    priceControl: 'MOVING_AVERAGE',
    valuedPerBatch,
    valuationPrice: null as bigint | null,
    stockValue: 0n,
  };
  const shelf = { onHand: 0 };
  const repository = {
    findSiteItemForUpdate: jest.fn(async () => ({ ...siteItem })),
    findOnHand: jest.fn(async () => String(shelf.onHand)),
    setValuation: jest.fn(async (_id: string, valuation: { valuationPrice: bigint; stockValue: bigint }) => {
      Object.assign(siteItem, valuation);
    }),
    addChange: jest.fn(),
  };
  return {
    service: new ItemValuationDomainService(repository as unknown as ItemValuationDomainRepository),
    siteItem,
    shelf,
  };
}

describe('a strip of tablets at a warehouse, at a moving average', () => {
  it('follows receipts, deliveries, a write-off, an invoice and a return', async () => {
    const { service, siteItem, shelf } = siteOf(false);

    // 100 received at 10.00, then 100 at 12.00
    await service.applyReceipt(source, 100, 100000n, { landed: false });
    shelf.onHand = 100;
    expect(siteItem).toMatchObject({ valuationPrice: 1000n, stockValue: 100000n });
    await service.applyReceipt(source, 100, 120000n, { landed: false });
    shelf.onHand = 200;
    expect(siteItem).toMatchObject({ valuationPrice: 1100n, stockValue: 220000n });

    // 50 delivered from the batch bought at 10.00 leave at 11.00
    shelf.onHand = 150;
    await expect(service.applyIssue(source, 50, 50000n)).resolves.toBe(55000n);
    expect(siteItem).toMatchObject({ valuationPrice: 1100n, stockValue: 165000n });

    // 10 damaged from the batch bought at 12.00 are written off at 11.00
    shelf.onHand = 140;
    await expect(service.applyIssue(source, 10, 12000n)).resolves.toBe(11000n);
    expect(siteItem).toMatchObject({ valuationPrice: 1100n, stockValue: 154000n });

    // The supplier's invoice comes in 14.00 higher on stock still on hand
    await service.applyInvoiceDifference(source, 1400n, 1400n);
    expect(siteItem).toMatchObject({ valuationPrice: 1110n, stockValue: 155400n });

    // 20 come back from a cancelled delivery at the price of the day
    shelf.onHand = 160;
    await expect(service.applyReturn(source, 20, 20000n)).resolves.toBe(22200n);
    expect(siteItem).toMatchObject({ valuationPrice: 1110n, stockValue: 177600n });

    // The last of the stock takes all the value that is left
    shelf.onHand = 0;
    await expect(service.applyIssue(source, 160, 0n)).resolves.toBe(177600n);
    expect(siteItem).toMatchObject({ valuationPrice: 1110n, stockValue: 0n });
  });
});

describe('the same strip valued per batch', () => {
  it('lets each batch leave and return at what it cost', async () => {
    const { service, siteItem, shelf } = siteOf(true);

    await service.applyReceipt(source, 100, 100000n, { landed: false });
    shelf.onHand = 100;
    await service.applyReceipt(source, 100, 120000n, { landed: false });
    shelf.onHand = 200;
    expect(siteItem).toMatchObject({ valuationPrice: 1100n, stockValue: 220000n });

    // 50 from the batch bought at 10.00 leave at 10.00
    shelf.onHand = 150;
    await expect(service.applyIssue(source, 50, 50000n)).resolves.toBe(50000n);
    expect(siteItem).toMatchObject({ valuationPrice: 1133n, stockValue: 170000n });

    // 50 from the batch bought at 12.00 leave at 12.00
    shelf.onHand = 100;
    await expect(service.applyIssue(source, 50, 60000n)).resolves.toBe(60000n);
    expect(siteItem).toMatchObject({ valuationPrice: 1100n, stockValue: 110000n });

    // 10 damaged from the batch bought at 12.00 are written off at 12.00
    shelf.onHand = 90;
    await expect(service.applyIssue(source, 10, 12000n)).resolves.toBe(12000n);
    expect(siteItem).toMatchObject({ valuationPrice: 1089n, stockValue: 98000n });

    // The 50 bought at 10.00 come back at 10.00
    shelf.onHand = 140;
    await expect(service.applyReturn(source, 50, 50000n)).resolves.toBe(50000n);
    expect(siteItem).toMatchObject({ valuationPrice: 1057n, stockValue: 148000n });
  });
});
