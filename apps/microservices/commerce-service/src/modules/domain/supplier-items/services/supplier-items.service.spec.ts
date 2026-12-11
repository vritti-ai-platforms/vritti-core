import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { type FilterCondition, FilterOperators } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SourcingRulesDomainRepository } from '../repositories/sourcing-rules.repository';
import type { SupplierItemsDomainRepository } from '../repositories/supplier-items.repository';
import { SupplierItemsDomainService } from './supplier-items.service';

function setup() {
  const findSiteUnits = jest.fn().mockResolvedValue([
    { inventoryItemId: 'item-1', uomId: 'strip' },
    { inventoryItemId: 'item-2', uomId: 'box' },
  ]);
  // The supplier's rules at the site: allowed for item-1, blocked for item-2, item-4 only in 2027
  const findForSourcing = jest.fn().mockResolvedValue([
    { inventoryItemId: 'item-1', isBlocked: false, validFrom: null, validTo: null },
    { inventoryItemId: 'item-2', isBlocked: true, validFrom: null, validTo: null },
    { inventoryItemId: 'item-4', isBlocked: false, validFrom: '2027-01-01', validTo: '2027-12-31' },
  ]);
  const repository = { findSiteUnits } as unknown as SupplierItemsDomainRepository;
  const sourcingRules = { findForSourcing } as unknown as SourcingRulesDomainRepository;
  const service = new SupplierItemsDomainService({} as PrimaryDatabaseService, repository, sourcingRules);
  return { service, findSiteUnits, findSourcingRules: findForSourcing };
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
    const { service, findSiteUnits, findSourcingRules } = setup();
    await expect(service.findSiteUnits('sup-1', 'site-1', [])).resolves.toEqual(new Map());
    await expect(service.findSourcing('sup-1', 'site-1', [])).resolves.toEqual([]);
    expect(findSiteUnits).not.toHaveBeenCalled();
    expect(findSourcingRules).not.toHaveBeenCalled();
  });
});

describe('SupplierItemsDomainService.findSourcing', () => {
  it("places each line in the site's sourcing rules for the supplier, whatever the line's unit", async () => {
    const { service, findSourcingRules } = setup();
    const sourcing = await service.findSourcing('sup-1', 'site-1', [
      { inventoryItemId: 'item-1', uomId: 'strip' },
      { inventoryItemId: 'item-1', uomId: 'box' },
      { inventoryItemId: 'item-2' },
      { inventoryItemId: 'item-3' },
    ]);
    expect(findSourcingRules).toHaveBeenCalledWith('sup-1', 'site-1', ['item-1', 'item-2', 'item-3']);
    expect(sourcing).toEqual(['HAS_SOURCING_RULE', 'HAS_SOURCING_RULE', 'BLOCKED', 'NOT_LISTED']);
  });

  it("counts a rule only on the days it is in force, on the line's date", async () => {
    const { service } = setup();
    const sourcing = await service.findSourcing('sup-1', 'site-1', [
      { inventoryItemId: 'item-4', onDate: '2026-12-31' },
      { inventoryItemId: 'item-4', onDate: '2027-01-01' },
      { inventoryItemId: 'item-4', onDate: '2027-12-31' },
      { inventoryItemId: 'item-4', onDate: '2028-01-01' },
    ]);
    expect(sourcing).toEqual(['NOT_LISTED', 'HAS_SOURCING_RULE', 'HAS_SOURCING_RULE', 'NOT_LISTED']);
  });
});

function rulesSetup(
  options: {
    existing?: { id: string; supplierId: string }[];
    preferredOfOthers?: { id: string; supplierName: string }[];
    selling?: string[];
    notOrderable?: { supplierId: string; supplierName: string }[];
    withOwnPurchasingData?: string[];
  } = {},
) {
  const repository = {
    findSupplierItemsOf: jest
      .fn()
      .mockImplementation((_supplierId: string, ids: string[]) =>
        Promise.resolve(ids.map((id) => ({ id, inventoryItemId: id.replace('si', 'item') }))),
      ),
    assertMinOrderFitsUnits: jest.fn(),
    findItemIdsWithPurchasingData: jest.fn().mockResolvedValue(options.withOwnPurchasingData ?? []),
    updatePurchasingData: jest.fn(),
    insertPurchasingData: jest.fn(),
    deletePurchasingData: jest.fn(),
    findPurchasingDataForTable: jest.fn().mockResolvedValue({ result: [], count: 0 }),
  };
  const sourcingRules = {
    findSuppliersSellingItem: jest
      .fn()
      .mockImplementation((_itemId: string, ids: string[]) => Promise.resolve(options.selling ?? ids)),
    findOfSuppliers: jest.fn().mockResolvedValue(options.existing ?? []),
    findPreferredOfOthers: jest.fn().mockResolvedValue(options.preferredOfOthers ?? []),
    findNotOrderableAtSite: jest.fn().mockResolvedValue(options.notOrderable ?? []),
    clearPreferred: jest.fn(),
    insertRules: jest.fn(),
    updateRules: jest.fn(),
    deleteRules: jest.fn(),
    findOfItemAtSite: jest
      .fn()
      .mockImplementation((_itemId: string, _siteId: string, ids: string[]) =>
        Promise.resolve(ids.map((id) => ({ id, validFrom: null, validTo: '2027-01-31' }))),
      ),
    findForSupplierTable: jest.fn().mockResolvedValue({ result: [], count: 0 }),
    findForItemTable: jest.fn().mockResolvedValue({ result: [], count: 0 }),
  };
  const database = { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService;
  const service = new SupplierItemsDomainService(
    database,
    repository as unknown as SupplierItemsDomainRepository,
    sourcingRules as unknown as SourcingRulesDomainRepository,
  );
  return { service, repository, sourcingRules };
}

function tableState(context: FilterCondition[]): TableState {
  return {
    filters: { panel: [], context },
    sort: [],
    columnVisibility: {},
    columnOrder: [],
    columnSizing: {},
    columnPinning: { left: [], right: [] },
    lockedColumnSizing: false,
    density: 'normal',
    filterOrder: [],
    filterVisibility: {},
    search: null,
    pagination: { limit: 20, offset: 0 },
  };
}

function equals(field: string, value: string): FilterCondition {
  return { field, operator: FilterOperators.EQUALS, value };
}

describe('SupplierItemsDomainService sourcing rules', () => {
  const add = { inventoryItemId: 'item-1', supplierIds: ['sup-1', 'sup-2'] };

  it("adds a rule at the site for each supplier that has none, at the request's site", async () => {
    const { service, sourcingRules } = rulesSetup({ existing: [{ id: 'rule-1', supplierId: 'sup-1' }] });
    const result = await service.createSourcingRules({ ...add, rule: 'ALLOWED' }, 'site-1');
    expect(sourcingRules.insertRules).toHaveBeenCalledWith([
      {
        siteId: 'site-1',
        inventoryItemId: 'item-1',
        supplierId: 'sup-2',
        isPreferred: false,
        isBlocked: false,
        validFrom: null,
        validTo: null,
      },
    ]);
    expect(sourcingRules.clearPreferred).not.toHaveBeenCalled();
    expect(result.message).toBe('1 sourcing rule added, 1 already set.');
  });

  it("takes a new preferred rule over from the item's preferred rule at the site", async () => {
    const { service, sourcingRules } = rulesSetup();
    await service.createSourcingRules(
      { inventoryItemId: 'item-1', supplierIds: ['sup-2'], rule: 'PREFERRED' },
      'site-1',
    );
    expect(sourcingRules.clearPreferred).toHaveBeenCalledWith('item-1', 'site-1', []);
    expect(sourcingRules.insertRules).toHaveBeenCalledWith([expect.objectContaining({ isPreferred: true })]);
  });

  it('refuses preferring two suppliers', async () => {
    const { service, sourcingRules } = rulesSetup();
    await expect(service.createSourcingRules({ ...add, rule: 'PREFERRED' }, 'site-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'One Preferred Supplier' }),
    });
    expect(sourcingRules.insertRules).not.toHaveBeenCalled();
  });

  it("refuses a supplier that doesn't sell the item", async () => {
    const { service, sourcingRules } = rulesSetup({ selling: ['sup-1'] });
    await expect(service.createSourcingRules({ ...add, rule: 'ALLOWED' }, 'site-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: "Supplier Doesn't Sell the Item" }),
    });
    expect(sourcingRules.insertRules).not.toHaveBeenCalled();
  });

  it('previews the new rules, those already set, the preferred supplier replaced and those not orderable', async () => {
    const { service } = rulesSetup({
      existing: [{ id: 'rule-1', supplierId: 'sup-1' }],
      preferredOfOthers: [{ id: 'rule-9', supplierName: 'Old Supplier' }],
      notOrderable: [{ supplierId: 'sup-2', supplierName: 'New Supplier' }],
    });
    const preview = await service.findSourcingRulesAddPreview({ ...add, rule: 'PREFERRED' }, 'site-1');
    expect(preview).toEqual({
      newCount: 1,
      existingCount: 1,
      replacedPreferredSupplierName: 'Old Supplier',
      notOrderableSupplierNames: ['New Supplier'],
    });
  });

  it("doesn't warn about ordering from a blocked supplier", async () => {
    const { service, sourcingRules } = rulesSetup({
      notOrderable: [{ supplierId: 'sup-2', supplierName: 'New Supplier' }],
    });
    const preview = await service.findSourcingRulesAddPreview({ ...add, rule: 'BLOCKED' }, 'site-1');
    expect(sourcingRules.findNotOrderableAtSite).not.toHaveBeenCalled();
    expect(preview.notOrderableSupplierNames).toEqual([]);
  });

  it('prefers a rule after clearing the preferred one at the site', async () => {
    const { service, sourcingRules } = rulesSetup();
    await service.updateSourcingRules({ inventoryItemId: 'item-1', ids: ['rule-1'], rule: 'PREFERRED' }, 'site-1');
    expect(sourcingRules.clearPreferred).toHaveBeenCalledWith('item-1', 'site-1', ['rule-1']);
    expect(sourcingRules.updateRules).toHaveBeenCalledWith(['rule-1'], {
      isPreferred: true,
      isBlocked: false,
      validFrom: undefined,
      validTo: undefined,
    });
  });

  it("refuses a start after a selected rule's end", async () => {
    const { service, sourcingRules } = rulesSetup();
    await expect(
      service.updateSourcingRules({ inventoryItemId: 'item-1', ids: ['rule-1'], validFrom: '2027-02-01' }, 'site-1'),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Invalid Validity' }) });
    expect(sourcingRules.updateRules).not.toHaveBeenCalled();
  });

  it("refuses rules that are not the item's at the site", async () => {
    const { service, sourcingRules } = rulesSetup();
    sourcingRules.findOfItemAtSite.mockResolvedValueOnce([]);
    await expect(
      service.deleteSourcingRules({ inventoryItemId: 'item-1', ids: ['rule-1'] }, 'site-1'),
    ).rejects.toMatchObject({ status: 404 });
    expect(sourcingRules.deleteRules).not.toHaveBeenCalled();
  });

  it("reads each rule's validity on the purchasing org table's as-of day", async () => {
    const { service, sourcingRules } = rulesSetup();
    sourcingRules.findForSupplierTable.mockResolvedValueOnce({
      result: [
        {
          id: 'rule-1',
          validFrom: '2027-01-01',
          validTo: '2027-06-30',
          isPreferred: false,
          isBlocked: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      count: 1,
    });
    const { result } = await service.findSourcingRulesForTable(
      'sup-1',
      tableState([equals('site', 'site-1'), equals('asOf', '2027-03-01')]),
    );
    expect(result[0].validity).toBe('IN_FORCE');
  });

  it('lists nothing on the purchasing org table until it names a site', async () => {
    const { service, sourcingRules } = rulesSetup();
    await expect(service.findSourcingRulesForTable('sup-1', tableState([]))).resolves.toEqual({ result: [], count: 0 });
    expect(sourcingRules.findForSupplierTable).not.toHaveBeenCalled();
  });

  it("lists the item's rules at the request's site", async () => {
    const { service, sourcingRules } = rulesSetup();
    await service.findItemSourcingRulesForTable('item-1', 'site-1', tableState([]));
    expect(sourcingRules.findForItemTable).toHaveBeenCalledWith('item-1', 'site-1', expect.anything());
  });
});

describe('SupplierItemsDomainService purchasing data', () => {
  const siteId = '019b0000-0000-7000-8000-000000000001';

  it('updates the items that hold their own values and inserts the rest at each level, setting only the field given', async () => {
    const { service, repository } = rulesSetup({ withOwnPurchasingData: ['si-1'] });
    const result = await service.bulkSetPurchasingData({
      supplierId: 'sup-1',
      targets: [
        { supplierItemId: 'si-1', siteId: 'site-1' },
        { supplierItemId: 'si-2', siteId: 'site-1' },
        { supplierItemId: 'si-1', siteId: null },
      ],
      leadTimeDays: 4,
    });
    const values = { leadTimeDays: 4, minOrderQuantity: undefined };
    expect(repository.findItemIdsWithPurchasingData).toHaveBeenCalledWith(['si-1', 'si-2'], 'site-1');
    expect(repository.findItemIdsWithPurchasingData).toHaveBeenCalledWith(['si-1'], null);
    expect(repository.updatePurchasingData).toHaveBeenCalledWith(['si-1'], 'site-1', values);
    expect(repository.insertPurchasingData).toHaveBeenCalledWith([
      { supplierItemId: 'si-2', siteId: 'site-1', ...values },
    ]);
    expect(result.message).toBe('Purchasing data saved for 3 items.');
  });

  it('refuses setting nothing', async () => {
    const { service, repository } = rulesSetup();
    await expect(
      service.bulkSetPurchasingData({ supplierId: 'sup-1', targets: [{ supplierItemId: 'si-1', siteId: null }] }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Nothing to Set' }) });
    expect(repository.insertPurchasingData).not.toHaveBeenCalled();
  });

  it("refuses items that are not the supplier's", async () => {
    const { service, repository } = rulesSetup();
    repository.findSupplierItemsOf.mockResolvedValueOnce([]);
    await expect(
      service.deletePurchasingData({ supplierId: 'sup-1', targets: [{ supplierItemId: 'si-1', siteId: null }] }),
    ).rejects.toMatchObject({ status: 404 });
    expect(repository.deletePurchasingData).not.toHaveBeenCalled();
  });

  it('removes the records at each target level only', async () => {
    const { service, repository } = rulesSetup();
    await service.deletePurchasingData({
      supplierId: 'sup-1',
      targets: [
        { supplierItemId: 'si-1', siteId: 'site-1' },
        { supplierItemId: 'si-1', siteId: null },
      ],
    });
    expect(repository.deletePurchasingData).toHaveBeenCalledWith(['si-1'], 'site-1');
    expect(repository.deletePurchasingData).toHaveBeenCalledWith(['si-1'], null);
  });

  it('reads the table at the site its context names, nothing without one', async () => {
    const { service, repository } = rulesSetup();
    await expect(service.findPurchasingDataForTable('sup-1', tableState([]))).resolves.toEqual({
      result: [],
      count: 0,
    });
    expect(repository.findPurchasingDataForTable).not.toHaveBeenCalled();
    await service.findPurchasingDataForTable('sup-1', tableState([equals('site', siteId)]));
    expect(repository.findPurchasingDataForTable).toHaveBeenLastCalledWith('sup-1', siteId, expect.anything());
  });
});
