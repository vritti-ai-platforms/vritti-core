import 'reflect-metadata';
import type { PurchaseItemRow } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Logger } from '@nestjs/common';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchaseApprovalStatusValues, PurchaseStatusValues } from '@/db/schema';
import { SitePurchasesItemsService } from './site-purchases-items.service';

beforeAll(() => Logger.overrideLogger(false));

const headers = { siteId: 'site-a', userId: 'user-1' } as NatsHeaders;

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202612-0001',
    status: PurchaseStatusValues.OPEN,
    approvalStatus: PurchaseApprovalStatusValues.DRAFT,
    siteId: 'site-a',
    ...overrides,
  }) as PurchaseRow;

const item = (id: string, overrides: Partial<PurchaseItemRow> = {}): PurchaseItemRow =>
  ({
    id,
    inventoryItemName: `Item ${id}`,
    allocatedPrimaryQty: '0',
    releasedPrimaryQty: 0,
    releasedAt: null,
    ...overrides,
  }) as PurchaseItemRow;

// The service over the real domain rules, with the item writes and the repository reads stubbed
function setup(found: PurchaseRow, items: PurchaseItemRow[]) {
  const itemsService = new PurchaseItemsDomainService({} as never);
  const update = jest.spyOn(itemsService, 'update').mockResolvedValue(undefined);
  const purchasingOrgItemsService = { recordItemChange: jest.fn(), removeItems: jest.fn() };
  const remove = purchasingOrgItemsService.removeItems;
  const purchasesRepository = { findDetailOrThrow: jest.fn().mockResolvedValue(found) };
  const purchaseItemsRepository = {
    findOnPurchaseOrThrow: jest.fn().mockResolvedValue(items[0]),
    findManyOnPurchaseOrThrow: jest.fn().mockResolvedValue(items),
  };
  const database = { runInTransaction: (fn: () => Promise<unknown>) => fn() };
  const service = new SitePurchasesItemsService(
    database as never,
    new PurchasesDomainService({} as never),
    purchasesRepository as never,
    itemsService,
    purchaseItemsRepository as never,
    purchasingOrgItemsService as never,
    {} as never,
    {} as never,
  );
  return { service, update, remove, recordItemChange: purchasingOrgItemsService.recordItemChange };
}

describe('SitePurchasesItemsService — changing items', () => {
  it('changes and removes an item neither allocated nor released', async () => {
    const { service, update, remove, recordItemChange } = setup(purchase(), [item('a')]);
    await service.update({ id: 'pur-1', itemId: 'a', primaryQty: 12 }, headers);
    await service.delete('pur-1', 'a', headers);
    expect(update).toHaveBeenCalledTimes(1);
    expect(recordItemChange).toHaveBeenCalledWith(
      'pur-1',
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ primaryQty: 12 }),
      undefined,
    );
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }), [
      expect.objectContaining({ id: 'a' }),
    ]);
  });

  it('refuses changing an allocated item (409)', async () => {
    const { service, update } = setup(purchase(), [item('a', { allocatedPrimaryQty: '4' })]);
    await expect(service.update({ id: 'pur-1', itemId: 'a', primaryQty: 12 }, headers)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Being Bought' },
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses removing a released item (409)', async () => {
    const { service, remove } = setup(purchase(), [
      item('a', { allocatedPrimaryQty: '10', releasedPrimaryQty: 10, releasedAt: new Date() }),
    ]);
    await expect(service.delete('pur-1', 'a', headers)).rejects.toMatchObject({ status: 409 });
    expect(remove).not.toHaveBeenCalled();
  });

  it('refuses a bulk removal whole when any item is allocated or released, naming each one', async () => {
    const { service, remove } = setup(purchase(), [
      item('a'),
      item('b', { allocatedPrimaryQty: '2' }),
      item('c', { allocatedPrimaryQty: '10', releasedPrimaryQty: 10, releasedAt: new Date() }),
    ]);
    await expect(service.bulkDelete({ id: 'pur-1', itemIds: ['a', 'b', 'c'] }, headers)).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ field: 'itemIds.b' }, { field: 'itemIds.c' }] },
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it.each([
    PurchaseApprovalStatusValues.SUBMITTED,
    PurchaseApprovalStatusValues.APPROVED,
  ])('refuses changing the items of a %s purchase (409)', async (approvalStatus) => {
    const { service, update, remove } = setup(purchase({ approvalStatus }), [item('a')]);
    await expect(service.update({ id: 'pur-1', itemId: 'a', notes: 'x' }, headers)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Cannot Change Items' },
    });
    await expect(service.delete('pur-1', 'a', headers)).rejects.toMatchObject({ status: 409 });
    expect(update).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('refuses changing the items of a purchase the site did not raise (403)', async () => {
    const { service, update, remove } = setup(purchase({ siteId: null }), [item('a')]);
    await expect(service.update({ id: 'pur-1', itemId: 'a', notes: 'x' }, headers)).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.delete('pur-1', 'a', headers)).rejects.toMatchObject({ status: 403 });
    expect(update).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});
