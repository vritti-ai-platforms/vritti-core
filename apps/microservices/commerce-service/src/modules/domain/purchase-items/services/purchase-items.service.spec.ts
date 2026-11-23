import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { PurchaseStatusValues } from '@/db/schema';
import type { PurchaseItemRow } from '../repositories/purchase-items.repository';
import { type ItemsPurchase, PurchaseItemsDomainService } from './purchase-items.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = { id: 'pur-1', purchaseNumber: 'PUR-2026-0142', status: PurchaseStatusValues.OPEN } as ItemsPurchase;

function item(id: string, allocatedPrimaryQty = '0'): PurchaseItemRow {
  return { id, inventoryItemName: `Item ${id}`, allocatedPrimaryQty } as PurchaseItemRow;
}

// The service over a stub repository that records the one delete
function setup() {
  const repository = { deleteManyOnPurchase: jest.fn().mockResolvedValue({ count: 2 }) };
  return { service: new PurchaseItemsDomainService(repository as never), repository };
}

describe('PurchaseItemsDomainService.removeMany', () => {
  it('removes every item in one statement', async () => {
    const { service, repository } = setup();
    await service.removeMany(purchase, [item('a'), item('b')]);
    expect(repository.deleteManyOnPurchase).toHaveBeenCalledTimes(1);
    expect(repository.deleteManyOnPurchase).toHaveBeenCalledWith('pur-1', ['a', 'b']);
  });

  it('refuses the whole selection when any item is allocated, naming each one', async () => {
    const { service, repository } = setup();
    await expect(service.removeMany(purchase, [item('a'), item('b', '40')])).rejects.toMatchObject({
      response: { errors: [{ field: 'itemIds.b', message: 'Allocated to a supplier' }] },
    });
    expect(repository.deleteManyOnPurchase).not.toHaveBeenCalled();
  });

  it('refuses once the purchase is no longer open', async () => {
    const { service, repository } = setup();
    await expect(
      service.removeMany({ ...purchase, status: PurchaseStatusValues.CANCELLED }, [item('a')]),
    ).rejects.toThrow();
    expect(repository.deleteManyOnPurchase).not.toHaveBeenCalled();
  });
});
