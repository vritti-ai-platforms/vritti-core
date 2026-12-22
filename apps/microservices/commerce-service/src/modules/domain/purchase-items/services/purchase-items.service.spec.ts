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

describe('PurchaseItemsDomainService — a site purchase holds items for its own site only', () => {
  const sitePurchase = { ...purchase, siteId: 'site-a' } as ItemsPurchase;

  // The service over a stub repository that finds nothing on the purchase yet and records any insert
  function setupAdd() {
    const repository = {
      findForInventoryItem: jest.fn().mockResolvedValue(undefined),
      findOnPurchaseItemIds: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'new-item' }),
      createMany: jest.fn().mockResolvedValue([{ id: 'new-item' }]),
    };
    return { service: new PurchaseItemsDomainService(repository as never), repository };
  }

  const fields = { inventoryItemId: 'inv-1', primaryQty: 10 };

  it('refuses adding an item for another site as Wrong Site (400)', async () => {
    const { service, repository } = setupAdd();
    await expect(service.add(sitePurchase, { ...fields, siteId: 'site-b' }, 'grp-1')).rejects.toMatchObject({
      status: 400,
      response: { label: 'Wrong Site', errors: [{ field: 'siteId', message: 'Not the site that raised it' }] },
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('adds an item for the site that raised it', async () => {
    const { service, repository } = setupAdd();
    await service.add(sitePurchase, { ...fields, siteId: 'site-a' }, 'grp-1');
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ siteId: 'site-a' }));
  });

  it('refuses a bulk add for another site as Wrong Site (400)', async () => {
    const { service, repository } = setupAdd();
    await expect(
      service.addMany(
        sitePurchase,
        'site-b',
        [{ ...fields, inventoryItemName: 'Item 1', primaryUomSymbol: 'tab', purchasingGroupId: 'grp-1' }],
        {
          neededBy: null,
          defaultOrderDate: null,
        },
      ),
    ).rejects.toMatchObject({ status: 400, response: { label: 'Wrong Site' } });
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  it('takes items for any site on a purchase no site raised', async () => {
    const { service, repository } = setupAdd();
    await service.add({ ...purchase, siteId: null } as ItemsPurchase, { ...fields, siteId: 'site-b' }, 'grp-1');
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ siteId: 'site-b' }));
  });
});

describe('PurchaseItemsDomainService.assertNotSourced', () => {
  const { service } = setup();

  function unsourced(id: string, allocatedPrimaryQty = '0'): PurchaseItemRow {
    return { ...item(id, allocatedPrimaryQty), releasedAt: null, releasedPrimaryQty: 0 } as PurchaseItemRow;
  }

  // The refusal assertNotSourced throws for the items
  function refusalOf(items: PurchaseItemRow[]): unknown {
    try {
      service.assertNotSourced(items);
    } catch (error) {
      return error;
    }
    throw new Error('Expected a refusal');
  }

  it('passes items neither allocated nor released', () => {
    expect(() => service.assertNotSourced([unsourced('a'), unsourced('b')])).not.toThrow();
  });

  it('refuses allocated or released items (409), naming each one', () => {
    const released = { ...unsourced('b', '10'), releasedAt: new Date(), releasedPrimaryQty: 10 } as PurchaseItemRow;
    expect(refusalOf([unsourced('a', '5'), released])).toMatchObject({
      status: 409,
      response: {
        label: 'Being Bought',
        errors: [
          { field: 'itemIds.a', message: 'Allocated to a supplier' },
          { field: 'itemIds.b', message: 'Released for ordering' },
        ],
      },
    });
  });
});
