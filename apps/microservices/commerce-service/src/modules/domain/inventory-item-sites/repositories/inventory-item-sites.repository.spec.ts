import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { getColumns } from '@vritti/api-sdk/drizzle-orm';
import { inventoryItemSites } from '@/db/schema';
import { InventoryItemSitesDomainRepository } from './inventory-item-sites.repository';

const moneyColumns = Object.values(getColumns(inventoryItemSites)).filter((column) => column.getSQLType() === 'bigint');

describe('InventoryItemSitesDomainRepository', () => {
  let selected: Record<string, unknown>;
  let repository: InventoryItemSitesDomainRepository;

  beforeEach(() => {
    const query = {
      from: () => query,
      innerJoin: () => query,
      leftJoin: () => query,
      where: () => Promise.resolve([]),
    };
    const select = jest.fn((fields: Record<string, unknown>) => {
      selected = fields;
      return query;
    });
    repository = new InventoryItemSitesDomainRepository({
      drizzleClient: { select },
    } as unknown as PrimaryDatabaseService);
  });

  // A raw amount reaching the reply cannot be sent, which breaks the page showing the stock
  it.each([
    ['at one site', () => repository.findStockAtSite('item', 'site')],
    ['by site', () => repository.findStockBySite('item', undefined)],
  ])('reads the stock %s without a raw amount of the site item', async (_name, read) => {
    await read();
    expect(moneyColumns.length).toBeGreaterThan(0);
    expect(Object.values(selected).filter((field) => moneyColumns.includes(field as never))).toEqual([]);
    expect(selected).not.toHaveProperty('valuationPrice');
    expect(selected).toHaveProperty('stockValue');
  });
});
