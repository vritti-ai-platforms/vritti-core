import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SupplierItemsDomainRepository } from '../repositories/supplier-items.repository';
import { SupplierItemsDomainService } from './supplier-items.service';

function setup() {
  const findSiteUnits = jest.fn().mockResolvedValue([
    { inventoryItemId: 'item-1', uomId: 'strip' },
    { inventoryItemId: 'item-2', uomId: 'box' },
  ]);
  // At the site the supplier is on the source list for item-1 in strips, blocked for it in boxes, and blocked for item-2;
  // entries out of force never come back
  const findSourceListEntries = jest.fn().mockResolvedValue([
    { inventoryItemId: 'item-1', uomId: 'strip', isBlocked: false },
    { inventoryItemId: 'item-1', uomId: 'box', isBlocked: true },
    { inventoryItemId: 'item-2', uomId: 'box', isBlocked: true },
  ]);
  const repository = { findSiteUnits, findSourceListEntries } as unknown as SupplierItemsDomainRepository;
  const service = new SupplierItemsDomainService({} as PrimaryDatabaseService, repository);
  return { service, findSiteUnits, findSourceListEntries };
}

beforeAll(() => Logger.overrideLogger(false));

describe('SupplierItemsDomainService at a site', () => {
  it('maps each supplied item to the unit the supplier sells it in there, asking once per item', async () => {
    const { service, findSiteUnits } = setup();
    const units = await service.findSiteUnits('sup-1', 'site-1', ['item-1', 'item-2', 'item-1', 'item-3']);
    expect(findSiteUnits).toHaveBeenCalledWith('sup-1', 'site-1', ['item-1', 'item-2', 'item-3']);
    expect([...units]).toEqual([
      ['item-1', 'strip'],
      ['item-2', 'box'],
    ]);
  });

  it('skips the queries for no items', async () => {
    const { service, findSiteUnits, findSourceListEntries } = setup();
    await expect(service.findSiteUnits('sup-1', 'site-1', [])).resolves.toEqual(new Map());
    await expect(service.findSourcing('sup-1', 'site-1', [])).resolves.toEqual([]);
    expect(findSiteUnits).not.toHaveBeenCalled();
    expect(findSourceListEntries).not.toHaveBeenCalled();
  });
});

describe('SupplierItemsDomainService.findSourcing', () => {
  it("places each line on the site's source list in its unit, in any unit without one", async () => {
    const { service, findSourceListEntries } = setup();
    const sourcing = await service.findSourcing('sup-1', 'site-1', [
      { inventoryItemId: 'item-1', uomId: 'strip' },
      { inventoryItemId: 'item-1', uomId: 'box' },
      { inventoryItemId: 'item-1' },
      { inventoryItemId: 'item-2' },
      { inventoryItemId: 'item-3' },
    ]);
    expect(findSourceListEntries).toHaveBeenCalledWith('sup-1', 'site-1', ['item-1', 'item-2', 'item-3']);
    expect(sourcing).toEqual(['ON_SOURCE_LIST', 'BLOCKED', 'ON_SOURCE_LIST', 'BLOCKED', 'NOT_LISTED']);
  });
});
