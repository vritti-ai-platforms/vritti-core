import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { ValuationRunItemsDomainRepository } from '../repositories/valuation-run-items.repository';
import type { ValuationRunsDomainRepository } from '../repositories/valuation-runs.repository';
import { ValuationRunsDomainService } from './valuation-runs.service';

beforeAll(() => Logger.overrideLogger(false));

const run = { siteId: 'site-1', legalEntityId: 'le-1', method: 'FIFO', currencyCode: 'INR' } as const;

function setup(held: unknown[], receipts: unknown[]) {
  const repository = {
    findHeldStock: jest.fn().mockResolvedValue(held),
    findCoveringReceipts: jest.fn().mockResolvedValue(receipts),
    createRun: jest.fn().mockResolvedValue({ id: 'run-1' }),
  };
  const service = new ValuationRunsDomainService(
    repository as unknown as ValuationRunsDomainRepository,
    {} as ValuationRunItemsDomainRepository,
  );
  return { service, repository };
}

describe('ValuationRunsDomainService.create', () => {
  it('values each item the site holds from its own receipts and keeps the totals beside the book value', async () => {
    const { service, repository } = setup(
      [
        { inventoryItemSiteId: 'a', onHand: '700.000', stockValue: 1435000n, valuationPrice: 2050n },
        { inventoryItemSiteId: 'b', onHand: '10.000', stockValue: 5000n, valuationPrice: 500n },
      ],
      [
        { inventoryItemSiteId: 'a', quantity: 500, value: 1150000n },
        { inventoryItemSiteId: 'a', quantity: 500, value: 900000n },
      ],
    );
    await expect(service.create(run, 'user-1')).resolves.toMatchObject({ data: { id: 'run-1' } });
    expect(repository.createRun).toHaveBeenCalledWith(
      expect.objectContaining({ itemCount: 2, bookValue: 1440000n, runValue: 1515000n, runBy: 'user-1' }),
      [
        { inventoryItemSiteId: 'a', onHand: 700, bookValue: 1435000n, runValue: 1510000n, uncoveredQuantity: 0 },
        { inventoryItemSiteId: 'b', onHand: 10, bookValue: 5000n, runValue: 5000n, uncoveredQuantity: 10 },
      ],
    );
  });

  it('refuses a site that holds no stock', async () => {
    const { service, repository } = setup([], []);
    await expect(service.create(run, 'user-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing to Value' }),
    });
    expect(repository.createRun).not.toHaveBeenCalled();
  });
});
