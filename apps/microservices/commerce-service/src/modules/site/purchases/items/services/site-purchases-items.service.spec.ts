import 'reflect-metadata';
import type { PurchaseItemRow } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Logger } from '@nestjs/common';
import { PurchaseStatusValues } from '@/db/schema';
import { SitePurchasesItemsService } from './site-purchases-items.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202612-0001',
    status: PurchaseStatusValues.OPEN,
    siteId: 'site-a',
    ...overrides,
  }) as PurchaseRow;

const item = (id: string, overrides: Partial<PurchaseItemRow> = {}): PurchaseItemRow =>
  ({
    id,
    inventoryItemName: `Item ${id}`,
    allocatedPrimaryQty: '0',
    releasedAt: null,
    ...overrides,
  }) as PurchaseItemRow;

// The service over the real domain rules, with the item writes and the repository reads stubbed
function setup(found: PurchaseRow, items: PurchaseItemRow[]) {
  const itemsService = new PurchaseItemsDomainService({} as never);
  const update = jest.spyOn(itemsService, 'update').mockResolvedValue(undefined);
  const remove = jest.spyOn(itemsService, 'remove').mockResolvedValue(undefined);
  const removeMany = jest.spyOn(itemsService, 'removeMany').mockResolvedValue(undefined);
  const purchasesRepository = { findDetailOrThrow: jest.fn().mockResolvedValue(found) };
  const purchaseItemsRepository = {
    findOnPurchaseOrThrow: jest.fn().mockResolvedValue(items[0]),
    findManyOnPurchaseOrThrow: jest.fn().mockResolvedValue(items),
  };
  const service = new SitePurchasesItemsService(
    new PurchasesDomainService({} as never),
    purchasesRepository as never,
    itemsService,
    purchaseItemsRepository as never,
    {} as never,
    {} as never,
  );
  return { service, update, remove, removeMany };
}

describe('SitePurchasesItemsService — changing items', () => {
  it('changes and removes an item neither allocated nor released', async () => {
    const { service, update, remove } = setup(purchase(), [item('a')]);
    await service.update({ id: 'pur-1', itemId: 'a', primaryQty: 12 }, 'site-a');
    await service.delete('pur-1', 'a', 'site-a');
    expect(update).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('refuses changing an allocated item (409)', async () => {
    const { service, update } = setup(purchase(), [item('a', { allocatedPrimaryQty: '4' })]);
    await expect(service.update({ id: 'pur-1', itemId: 'a', primaryQty: 12 }, 'site-a')).rejects.toMatchObject({
      status: 409,
      response: { label: 'Being Bought' },
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses removing a released item (409)', async () => {
    const { service, remove } = setup(purchase(), [item('a', { releasedAt: new Date() })]);
    await expect(service.delete('pur-1', 'a', 'site-a')).rejects.toMatchObject({ status: 409 });
    expect(remove).not.toHaveBeenCalled();
  });

  it('refuses a bulk removal whole when any item is allocated or released, naming each one', async () => {
    const { service, removeMany } = setup(purchase(), [
      item('a'),
      item('b', { allocatedPrimaryQty: '2' }),
      item('c', { releasedAt: new Date() }),
    ]);
    await expect(service.bulkDelete({ id: 'pur-1', itemIds: ['a', 'b', 'c'] }, 'site-a')).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ field: 'itemIds.b' }, { field: 'itemIds.c' }] },
    });
    expect(removeMany).not.toHaveBeenCalled();
  });

  it('refuses changing the items of a purchase the site did not raise (403)', async () => {
    const { service, update, remove } = setup(purchase({ siteId: null }), [item('a')]);
    await expect(service.update({ id: 'pur-1', itemId: 'a', notes: 'x' }, 'site-a')).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.delete('pur-1', 'a', 'site-a')).rejects.toMatchObject({ status: 403 });
    expect(update).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});
