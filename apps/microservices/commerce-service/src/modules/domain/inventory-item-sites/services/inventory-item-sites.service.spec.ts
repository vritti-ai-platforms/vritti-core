import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { InventoryItemSite } from '@/db/schema';
import type { ManualBulkSiteItemDto } from '../dto/request/bulk-create-site-items.dto';
import type { ReorderPointReplenishmentDto } from '../dto/request/replenishment.dto';
import {
  InventoryItemSitesDomainRepository,
  type ItemToAdd,
  type SiteItemCounts,
  type SiteItemUsage,
} from '../repositories/inventory-item-sites.repository';
import { InventoryItemSitesDomainService } from './inventory-item-sites.service';

beforeAll(() => Logger.overrideLogger(false));

// The repository's guards over a stubbed count: how many of the requested items the site carries and has blocked
function guards(counts: SiteItemCounts) {
  return Object.assign(Object.create(InventoryItemSitesDomainRepository.prototype), {
    countAtSite: jest.fn().mockResolvedValue(counts),
  }) as InventoryItemSitesDomainRepository;
}

const reorder = (overrides: Partial<ReorderPointReplenishmentDto> = {}): ReorderPointReplenishmentDto => ({
  inventoryItemId: 'item-1',
  replenishment: 'REORDER_POINT',
  safetyStock: 10,
  reorderPoint: 20,
  maxStock: 60,
  ...overrides,
});

describe('InventoryItemSitesDomainRepository guards', () => {
  it('accepts items the site carries', async () => {
    await expect(
      guards({ requested: 1, carried: 1, blocked: 0 }).isAddedToSite(['item-1'], 'items', 'site-1'),
    ).resolves.toBeUndefined();
  });

  it('refuses on the given field when the site does not carry every item', async () => {
    await expect(
      guards({ requested: 2, carried: 1, blocked: 0 }).isAddedToSite(['a', 'b'], 'items', 'site-1'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Not at Site',
        errors: [{ field: 'items', message: 'Not carried at this site' }],
      }),
    });
  });

  it('refuses purchasing a blocked item, but not stocking it', async () => {
    const repository = guards({ requested: 1, carried: 1, blocked: 1 });
    await expect(repository.isAddedToSite(['item-1'], 'items')).resolves.toBeUndefined();
    await expect(repository.canPurchaseAtSite(['item-1'], 'items')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Purchasing Blocked',
      }),
    });
  });
});

describe('InventoryItemSitesDomainService.replenishmentOf', () => {
  const service = new InventoryItemSitesDomainService({} as InventoryItemSitesDomainRepository);

  // The field errors a refused replenishment names
  function refusal(levels: ReorderPointReplenishmentDto, allowsDecimal = true) {
    try {
      service.replenishmentOf(levels, allowsDecimal);
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      return (error as BadRequestException).getResponse();
    }
    throw new Error('Expected the levels to be refused');
  }

  it('keeps no levels for manual replenishment', () => {
    expect(service.replenishmentOf({ replenishment: 'MANUAL' }, true)).toEqual({
      replenishment: 'MANUAL',
      safetyStock: null,
      reorderPoint: null,
      maxStock: null,
    });
  });

  it('keeps the given levels for a reorder point, a safety stock of 0 as 0', () => {
    expect(service.replenishmentOf(reorder(), true)).toEqual({
      replenishment: 'REORDER_POINT',
      safetyStock: 10,
      reorderPoint: 20,
      maxStock: 60,
    });
    expect(service.replenishmentOf(reorder({ safetyStock: 0 }), true)).toMatchObject({ safetyStock: 0 });
  });

  it('accepts a safety stock equal to the reorder point', () => {
    expect(service.replenishmentOf(reorder({ safetyStock: 20 }), true)).toMatchObject({ safetyStock: 20 });
  });

  it('refuses a safety stock above the reorder point', () => {
    expect(refusal(reorder({ safetyStock: 25 }))).toMatchObject({
      errors: [{ field: 'safetyStock', message: 'Must be at most the reorder point ({{qty:20}})' }],
    });
  });

  it('refuses a reorder point of 0', () => {
    expect(refusal(reorder({ safetyStock: 0, reorderPoint: 0 }))).toMatchObject({
      errors: [{ field: 'reorderPoint', message: 'Must be more than 0' }],
    });
  });

  it('refuses a maximum below the reorder point, and takes one equal to it', () => {
    const belowReorder = { field: 'maxStock', message: 'Must be at least the reorder point ({{qty:20}})' };
    expect(refusal(reorder({ maxStock: 15 }))).toMatchObject({ errors: [belowReorder] });
    expect(service.replenishmentOf(reorder({ maxStock: 20 }), true)).toMatchObject({ maxStock: 20 });
  });

  it('refuses fractional levels in a unit that cannot be split, and keeps them to 3 places in one that can', () => {
    expect(refusal(reorder({ safetyStock: 0.5, reorderPoint: 20.5, maxStock: 60.25 }), false)).toMatchObject({
      errors: [
        { field: 'safetyStock', message: 'Must come to a whole number of {{primaryUnit}}' },
        { field: 'reorderPoint', message: 'Must come to a whole number of {{primaryUnit}}' },
        { field: 'maxStock', message: 'Must come to a whole number of {{primaryUnit}}' },
      ],
    });
    expect(service.replenishmentOf(reorder({ safetyStock: 0.125, reorderPoint: 20.5 }), true)).toMatchObject({
      safetyStock: 0.125,
      reorderPoint: 20.5,
    });
  });
});

describe('InventoryItemSitesDomainService.delete', () => {
  const siteItem = { id: 'site-item-1', inventoryItemId: 'item-1', siteId: 'site-1' } as InventoryItemSite;
  const unused: SiteItemUsage = {
    onHand: 0,
    openPurchaseNumbers: [],
    openPurchaseOrderNumbers: [],
    draftAdjustmentCodes: [],
    draftReceiptNumbers: [],
  };

  // A service over a repository that finds the site item and reports the given usage of it
  function serviceWith(usage: Partial<SiteItemUsage>) {
    const repository = {
      findAtSiteOrThrow: jest.fn().mockResolvedValue(siteItem),
      findUsage: jest.fn().mockResolvedValue({ ...unused, ...usage }),
      findUsageOfItems: jest.fn(),
      deleteAtSite: jest.fn().mockResolvedValue(undefined),
    };
    return {
      service: new InventoryItemSitesDomainService(repository as unknown as InventoryItemSitesDomainRepository),
      repository,
    };
  }

  it('removes an item nothing ties to the site any more, with its location settings there', async () => {
    const { service, repository } = serviceWith({});
    await expect(service.delete({ inventoryItemId: 'item-1' })).resolves.toMatchObject({ success: true });
    expect(repository.deleteAtSite).toHaveBeenCalledWith(['item-1'], 'site-1');
  });

  it('refuses while stock is on hand or a purchase order still has some of it to bring', async () => {
    const { service, repository } = serviceWith({ onHand: 12, openPurchaseOrderNumbers: ['PO-202612-0003'] });
    await expect(service.delete({ inventoryItemId: 'item-1' })).rejects.toMatchObject({
      response: expect.objectContaining({
        detail:
          'The site still holds 12 of it on hand. Some of it is still to come on purchase order "PO-202612-0003".',
      }),
    });
    expect(repository.deleteAtSite).not.toHaveBeenCalled();
  });

  it('removes every selected item at once when nothing holds any of them', async () => {
    const { service, repository } = serviceWith({});
    repository.findUsageOfItems.mockResolvedValue([
      { ...unused, inventoryItemId: 'a', name: 'Paracetamol' },
      { ...unused, inventoryItemId: 'b', name: 'Dettol' },
    ]);
    await expect(service.deleteMany({ inventoryItemIds: ['a', 'b', 'a'] })).resolves.toEqual({
      success: true,
      message: '2 items removed from the site.',
    });
    expect(repository.findUsageOfItems).toHaveBeenCalledWith(['a', 'b'], undefined);
    expect(repository.deleteAtSite).toHaveBeenCalledWith(['a', 'b'], undefined);
  });

  it('removes nothing while any selected item is held or not carried, naming each', async () => {
    const { service, repository } = serviceWith({});
    repository.findUsageOfItems.mockResolvedValue([
      { ...unused, inventoryItemId: 'a', name: 'Paracetamol', onHand: 5 },
      { ...unused, inventoryItemId: 'b', name: 'Dettol' },
    ]);
    await expect(service.deleteMany({ inventoryItemIds: ['a', 'b', 'c'] })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Items Still in Use at Site',
        detail: "2 selected items can't be removed; untick them and remove the rest.",
        errors: [
          { field: 'items.c', message: 'Not carried at this site' },
          { field: 'items.a', message: 'Paracetamol: The site still holds 5 of it on hand.' },
        ],
      }),
    });
    expect(repository.deleteAtSite).not.toHaveBeenCalled();
  });

  it('refuses while a draft document could still bring stock of it', async () => {
    const { service, repository } = serviceWith({
      draftAdjustmentCodes: ['ADJ-7'],
      draftReceiptNumbers: ['GR-3', 'GR-4'],
    });
    await expect(service.delete({ inventoryItemId: 'item-1' })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Item Still in Use at Site',
        detail: 'It is on draft stock adjustment "ADJ-7". It is on draft goods receipts "GR-3", "GR-4".',
      }),
    });
    expect(repository.deleteAtSite).not.toHaveBeenCalled();
  });
});

describe('InventoryItemSitesDomainService bulk actions', () => {
  const tablet = { uomSymbol: 'tab', uomAllowDecimal: false, tracking: 'LOT' as const, atSite: false };
  const legalEntity = { defaultPriceControl: 'MOVING_AVERAGE', currencyCode: 'INR' } as const;

  // A service over a repository that finds the given items to add and blocks or unblocks the given number of rows
  function serviceWith({ found = [] as ItemToAdd[], blocked = 0, unblocked = 0 }) {
    const repository = {
      findItemsToAdd: jest.fn().mockResolvedValue(found),
      createMany: jest.fn().mockImplementation((rows: unknown[]) => Promise.resolve(rows)),
      blockMany: jest.fn().mockResolvedValue(blocked),
      unblockMany: jest.fn().mockResolvedValue(unblocked),
    };
    return {
      service: new InventoryItemSitesDomainService(repository as unknown as InventoryItemSitesDomainRepository),
      repository,
    };
  }

  const manual = (inventoryItemId: string): ManualBulkSiteItemDto => ({ inventoryItemId, replenishment: 'MANUAL' });

  it('adds every picked item with its own replenishment, by the given purchasing group', async () => {
    const { service, repository } = serviceWith({
      found: [
        { ...tablet, inventoryItemId: 'a' },
        { ...tablet, inventoryItemId: 'b', uomAllowDecimal: true },
      ],
    });
    await expect(
      service.createMany(
        [
          manual('a'),
          { inventoryItemId: 'b', replenishment: 'REORDER_POINT', safetyStock: 0, reorderPoint: 2.5, maxStock: 10 },
        ],
        'group-default',
        legalEntity,
      ),
    ).resolves.toEqual({ success: true, message: '2 items added to the site.' });
    expect(repository.findItemsToAdd).toHaveBeenCalledWith(['a', 'b']);
    expect(repository.createMany).toHaveBeenCalledWith([
      {
        inventoryItemId: 'a',
        purchasingGroupId: 'group-default',
        replenishment: 'MANUAL',
        safetyStock: null,
        reorderPoint: null,
        maxStock: null,
        priceControl: 'MOVING_AVERAGE',
        valuedPerBatch: false,
        valuationPrice: null,
      },
      {
        inventoryItemId: 'b',
        purchasingGroupId: 'group-default',
        replenishment: 'REORDER_POINT',
        safetyStock: 0,
        reorderPoint: 2.5,
        maxStock: 10,
        priceControl: 'MOVING_AVERAGE',
        valuedPerBatch: false,
        valuationPrice: null,
      },
    ]);
  });

  it('writes nothing while any picked item is missing or already carried, naming each by its field', async () => {
    const { service, repository } = serviceWith({
      found: [
        { ...tablet, inventoryItemId: 'a', atSite: true },
        { ...tablet, inventoryItemId: 'b' },
      ],
    });
    await expect(
      service.createMany([manual('a'), manual('b'), manual('c')], 'group-default', legalEntity),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Items Need Attention',
        detail: '2 selected items cannot be added; fix or untick them and add again.',
        errors: [
          { field: 'items.a', message: 'Already carried at this site' },
          { field: 'items.c', message: 'Item not found' },
        ],
      }),
    });
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  it('refuses a row whose levels break the single-add rules, naming each level in the primary unit', async () => {
    const { service, repository } = serviceWith({
      found: [
        { ...tablet, inventoryItemId: 'a' },
        { ...tablet, inventoryItemId: 'b' },
      ],
    });
    await expect(
      service.createMany(
        [
          manual('a'),
          { inventoryItemId: 'b', replenishment: 'REORDER_POINT', safetyStock: 25, reorderPoint: 20, maxStock: 15 },
        ],
        'group-default',
        legalEntity,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: [
          {
            field: 'items.b',
            message:
              'Safety stock: Must be at most the reorder point (20 tab); Maximum stock: Must be at least the reorder point (20 tab)',
          },
        ],
      }),
    });
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  it('refuses fractional levels for an item whose primary unit cannot be split', async () => {
    const { service, repository } = serviceWith({ found: [{ ...tablet, inventoryItemId: 'a' }] });
    await expect(
      service.createMany(
        [{ inventoryItemId: 'a', replenishment: 'REORDER_POINT', safetyStock: 0, reorderPoint: 10.5, maxStock: 20 }],
        'group-default',
        legalEntity,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: [{ field: 'items.a', message: 'Reorder point: Must come to a whole number of tab' }],
      }),
    });
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  it('refuses a reorder point of 0 and a maximum below the reorder point, and takes levels equal to it', async () => {
    const { service, repository } = serviceWith({
      found: [
        { ...tablet, inventoryItemId: 'a' },
        { ...tablet, inventoryItemId: 'b' },
        { ...tablet, inventoryItemId: 'c' },
      ],
    });
    await expect(
      service.createMany(
        [
          { inventoryItemId: 'a', replenishment: 'REORDER_POINT', safetyStock: 0, reorderPoint: 0, maxStock: 10 },
          { inventoryItemId: 'b', replenishment: 'REORDER_POINT', safetyStock: 5, reorderPoint: 10, maxStock: 9 },
          { inventoryItemId: 'c', replenishment: 'REORDER_POINT', safetyStock: 10, reorderPoint: 10, maxStock: 10 },
        ],
        'group-default',
        legalEntity,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: [
          { field: 'items.a', message: 'Reorder point: Must be more than 0' },
          { field: 'items.b', message: 'Maximum stock: Must be at least the reorder point (10 tab)' },
        ],
      }),
    });
    expect(repository.createMany).not.toHaveBeenCalled();
  });

  it('blocks the carried items still allowed, with the trimmed reason, and counts the rest as skipped', async () => {
    const { service, repository } = serviceWith({ blocked: 2 });
    await expect(
      service.blockMany({ inventoryItemIds: ['a', 'b', 'c'], reason: '  Recalled batch ' }),
    ).resolves.toEqual({
      success: true,
      message: 'Purchasing blocked for 2 items. Skipped 1 item not carried here or already blocked.',
    });
    expect(repository.blockMany).toHaveBeenCalledWith(['a', 'b', 'c'], 'Recalled batch', undefined);
  });

  it('refuses when none of the items can be blocked', async () => {
    const { service } = serviceWith({ blocked: 0 });
    await expect(service.blockMany({ inventoryItemIds: ['a'], reason: 'Recalled' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing to Block' }),
    });
  });

  it('allows purchasing of the blocked items and counts the rest as skipped', async () => {
    const { service, repository } = serviceWith({ unblocked: 1 });
    await expect(service.unblockMany({ inventoryItemIds: ['a', 'b', 'a'] })).resolves.toEqual({
      success: true,
      message: 'Purchasing allowed for 1 item. Skipped 1 item not blocked here.',
    });
    expect(repository.unblockMany).toHaveBeenCalledWith(['a', 'b'], undefined);
  });

  it('refuses when none of the items is blocked', async () => {
    const { service } = serviceWith({ unblocked: 0 });
    await expect(service.unblockMany({ inventoryItemIds: ['a'] })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not Blocked' }),
    });
  });
});

describe('InventoryItemSitesDomainService bulk add valuation', () => {
  it('names each item that lacks the standard price its legal entity values new items at', async () => {
    const repository = {
      findItemsToAdd: jest.fn().mockResolvedValue([
        { inventoryItemId: 'a', uomSymbol: 'tab', uomAllowDecimal: false, tracking: 'LOT', atSite: false },
        { inventoryItemId: 'b', uomSymbol: 'tab', uomAllowDecimal: false, tracking: 'LOT', atSite: false },
      ]),
      createMany: jest.fn().mockImplementation((rows: unknown[]) => Promise.resolve(rows)),
    };
    const service = new InventoryItemSitesDomainService(repository as unknown as InventoryItemSitesDomainRepository);
    const standard = { defaultPriceControl: 'STANDARD', currencyCode: 'INR' } as const;
    await expect(
      service.createMany(
        [
          { inventoryItemId: 'a', replenishment: 'MANUAL' },
          { inventoryItemId: 'b', replenishment: 'MANUAL', valuationPrice: { currency: 'INR', value: '20.50' } },
        ],
        'group-default',
        standard,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [{ field: 'items.a', message: 'A standard price is needed' }] }),
    });
    expect(repository.createMany).not.toHaveBeenCalled();
  });
});
