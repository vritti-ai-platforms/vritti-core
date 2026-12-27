import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { ItemValuationDomainRepository } from '../repositories/item-valuation.repository';
import { ItemValuationDomainService } from './item-valuation.service';

beforeAll(() => Logger.overrideLogger(false));

const source = {
  inventoryItemId: 'item-1',
  siteId: 'site-1',
  sourceType: 'OUTBOUND_DELIVERY',
  sourceId: 'dlv-1',
} as const;
const site = { siteId: 'site-1', leCurrencyCode: 'INR', userId: 'user-1' };

// The valuation of one item at one site over a stubbed repository; onHand is what the site holds when asked
function setup(
  siteItem: { valuationPrice: bigint | null; stockValue: bigint; valuedPerBatch?: boolean; priceControl?: string },
  onHand: string,
  tracking = 'LOT',
) {
  const repository = {
    findSiteItemForUpdate: jest.fn().mockResolvedValue({
      id: 'site-item-1',
      legalEntityId: 'le-1',
      siteId: 'site-1',
      inventoryItemId: 'item-1',
      priceControl: 'MOVING_AVERAGE',
      valuedPerBatch: false,
      ...siteItem,
    }),
    findOnHand: jest.fn().mockResolvedValue(onHand),
    findItemTracking: jest.fn().mockResolvedValue(tracking),
    setValuation: jest.fn(),
    setValuationControl: jest.fn(),
    addChange: jest.fn(),
  };
  return {
    service: new ItemValuationDomainService(repository as unknown as ItemValuationDomainRepository),
    repository,
  };
}

describe('ItemValuationDomainService.applyIssue', () => {
  it('takes what left out of the stock value at the valuation price, whatever its batch cost', async () => {
    // 150 were on hand at 22.00; 30 left from a batch bought at 26.00
    const { service, repository } = setup({ valuationPrice: 2200n, stockValue: 330000n }, '120');
    await expect(service.applyIssue(source, 30, 78000n)).resolves.toBe(66000n);
    expect(repository.setValuation).toHaveBeenCalledWith('site-item-1', { valuationPrice: 2200n, stockValue: 264000n });
    expect(repository.addChange).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'ISSUE', onHandBefore: 150, quantity: 30, value: 66000n, valueAfter: 264000n }),
    );
  });

  it('takes a batch out at its own cost when the item is valued per batch', async () => {
    const { service, repository } = setup({ valuationPrice: 2050n, stockValue: 4100n, valuedPerBatch: true }, '1');
    await expect(service.applyIssue(source, 1, 2300n)).resolves.toBe(2300n);
    expect(repository.setValuation).toHaveBeenCalledWith('site-item-1', { valuationPrice: 1800n, stockValue: 1800n });
  });

  it('keeps nothing for an item the site has never valued', async () => {
    const { service, repository } = setup({ valuationPrice: null, stockValue: 0n }, '5');
    await expect(service.applyIssue(source, 5, 900n)).resolves.toBe(0n);
    expect(repository.addChange).not.toHaveBeenCalled();
  });
});

describe('ItemValuationDomainService.applyReturn', () => {
  it('puts what came back into the stock value at the valuation price', async () => {
    const { service, repository } = setup({ valuationPrice: 2200n, stockValue: 264000n }, '150');
    await expect(service.applyReturn(source, 30, 78000n)).resolves.toBe(66000n);
    expect(repository.setValuation).toHaveBeenCalledWith('site-item-1', { valuationPrice: 2200n, stockValue: 330000n });
    expect(repository.addChange).toHaveBeenCalledWith(expect.objectContaining({ kind: 'RETURN', onHandBefore: 120 }));
  });
});

describe('ItemValuationDomainService.setPrice', () => {
  const dto = {
    inventoryItemId: 'item-1',
    priceControl: 'MOVING_AVERAGE',
    valuedPerBatch: false,
    valuationPrice: { currency: 'INR', value: '25.00' },
  } as const;

  it('revalues the stock on hand at the price set by hand', async () => {
    const { service, repository } = setup({ valuationPrice: 2200n, stockValue: 264000n }, '120');
    await service.setPrice(dto, site);
    expect(repository.setValuationControl).toHaveBeenCalledWith('site-item-1', {
      valuationPrice: 2500n,
      stockValue: 300000n,
      priceControl: 'MOVING_AVERAGE',
      valuedPerBatch: false,
    });
  });

  it('refuses switching per-batch valuation while the site holds stock', async () => {
    const { service, repository } = setup({ valuationPrice: 2200n, stockValue: 264000n }, '120');
    await expect(service.setPrice({ ...dto, valuedPerBatch: true }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Item Holds Stock' }),
    });
    expect(repository.setValuationControl).not.toHaveBeenCalled();
  });

  it('refuses valuing per batch an item with no batches, or one kept at a standard price', async () => {
    const untracked = setup({ valuationPrice: null, stockValue: 0n }, '0', 'QUANTITY');
    await expect(untracked.service.setPrice({ ...dto, valuedPerBatch: true }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'valuedPerBatch' })] }),
    });
    const standard = setup({ valuationPrice: null, stockValue: 0n }, '0');
    await expect(
      standard.service.setPrice({ ...dto, priceControl: 'STANDARD', valuedPerBatch: true }, site),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'priceControl' })] }),
    });
  });

  it('keeps the stock value of an item valued per batch, whose value is its batches', async () => {
    const { service, repository } = setup({ valuationPrice: 2050n, stockValue: 4100n, valuedPerBatch: true }, '2');
    await service.setPrice({ ...dto, valuedPerBatch: true, valuationPrice: { currency: 'INR', value: '20.50' } }, site);
    expect(repository.setValuationControl).toHaveBeenCalledWith(
      'site-item-1',
      expect.objectContaining({ stockValue: 4100n, valuedPerBatch: true }),
    );
    await expect(service.setPrice({ ...dto, valuedPerBatch: true }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Valued Per Batch' }),
    });
  });
});
