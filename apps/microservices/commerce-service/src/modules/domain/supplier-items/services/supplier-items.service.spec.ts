import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { type FilterCondition, FilterOperators } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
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
    { inventoryItemId: 'item-1', rule: 'ALLOWED', validFrom: null, validTo: null },
    { inventoryItemId: 'item-2', rule: 'BLOCKED', validFrom: null, validTo: null },
    { inventoryItemId: 'item-4', rule: 'ALLOWED', validFrom: '2027-01-01', validTo: '2027-12-31' },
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

type OrderTerms = { minOrderQuantity: number | null; orderMultiple: number | null };

function rulesSetup(options: { withOwnPurchasingData?: string[]; inForce?: OrderTerms } = {}) {
  const repository = {
    findSupplierItemsOf: jest
      .fn()
      .mockImplementation((_supplierId: string, ids: string[]) =>
        Promise.resolve(ids.map((id) => ({ id, inventoryItemId: id.replace('si', 'item') }))),
      ),
    findUnitsOf: jest.fn().mockResolvedValue([{ symbol: 'tab', decimals: 0 }]),
    findOrderTerms: jest.fn().mockResolvedValue([
      {
        inventoryItemName: 'Paracetamol',
        uomSymbol: 'tab',
        minOrderQuantity: null,
        orderMultiple: null,
        ...options.inForce,
      },
    ]),
    findItemIdsWithPurchasingData: jest.fn().mockResolvedValue(options.withOwnPurchasingData ?? []),
    updatePurchasingData: jest.fn(),
    insertPurchasingData: jest.fn(),
    deletePurchasingData: jest.fn(),
    findPurchasingDataForTable: jest.fn().mockResolvedValue({ result: [], count: 0 }),
  };
  const sourcingRules = {
    findForSupplierTable: jest.fn().mockResolvedValue({ result: [], count: 0 }),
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

describe('SupplierItemsDomainService purchasing data', () => {
  const siteId = '019b0000-0000-7000-8000-000000000001';

  it('updates the items that hold their own values and inserts the rest at each level, setting only the field given', async () => {
    const { service, repository } = rulesSetup({ withOwnPurchasingData: ['si-1'] });
    const result = await service.bulkSetPurchasingData(
      {
        supplierId: 'sup-1',
        targets: [
          { supplierItemId: 'si-1', siteId: 'site-1' },
          { supplierItemId: 'si-2', siteId: 'site-1' },
          { supplierItemId: 'si-1', siteId: null },
        ],
        leadTimeDays: 4,
      },
      'po-1',
    );
    const values = { leadTimeDays: 4, minOrderQuantity: undefined, orderMultiple: undefined };
    expect(repository.findItemIdsWithPurchasingData).toHaveBeenCalledWith(['si-1', 'si-2'], 'po-1', 'site-1');
    expect(repository.findItemIdsWithPurchasingData).toHaveBeenCalledWith(['si-1'], 'po-1', null);
    expect(repository.updatePurchasingData).toHaveBeenCalledWith(['si-1'], 'po-1', 'site-1', values);
    expect(repository.insertPurchasingData).toHaveBeenCalledWith([
      { supplierItemId: 'si-2', purchasingOrganizationId: 'po-1', siteId: 'site-1', ...values },
    ]);
    expect(result.message).toBe('Purchasing data saved for 3 items.');
  });

  it('refuses a minimum order or multiple with more decimals than the unit takes, each on its field', async () => {
    const { service, repository } = rulesSetup();
    await expect(
      service.bulkSetPurchasingData(
        {
          supplierId: 'sup-1',
          targets: [{ supplierItemId: 'si-1', siteId: null }],
          minOrderQuantity: 1.5,
          orderMultiple: 0.5,
        },
        'po-1',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: [
          { field: 'minOrderQuantity', message: 'Whole tab only' },
          { field: 'orderMultiple', message: 'Whole tab only' },
        ],
      }),
    });
    expect(repository.insertPurchasingData).not.toHaveBeenCalled();
  });

  it('refuses a minimum order in force that is not a whole number of the multiples in force', async () => {
    const set = (inForce: OrderTerms) =>
      rulesSetup({ inForce }).service.bulkSetPurchasingData(
        { supplierId: 'sup-1', targets: [{ supplierItemId: 'si-1', siteId: null }], orderMultiple: 40 },
        'po-1',
      );
    await expect(set({ minOrderQuantity: 50, orderMultiple: 40 })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Minimum Is Not a Multiple',
        errors: [{ field: 'minOrderQuantity', message: 'Must be a multiple of 40 tab' }],
      }),
    });
    await expect(set({ minOrderQuantity: 80, orderMultiple: 40 })).resolves.toMatchObject({ success: true });
  });

  it('refuses setting nothing', async () => {
    const { service, repository } = rulesSetup();
    await expect(
      service.bulkSetPurchasingData(
        { supplierId: 'sup-1', targets: [{ supplierItemId: 'si-1', siteId: null }] },
        'po-1',
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Nothing to Set' }) });
    expect(repository.insertPurchasingData).not.toHaveBeenCalled();
  });

  it("refuses items that are not the supplier's", async () => {
    const { service, repository } = rulesSetup();
    repository.findSupplierItemsOf.mockResolvedValueOnce([]);
    await expect(
      service.deletePurchasingData(
        { supplierId: 'sup-1', targets: [{ supplierItemId: 'si-1', siteId: null }] },
        'po-1',
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(repository.deletePurchasingData).not.toHaveBeenCalled();
  });

  it('removes the records at each target level only', async () => {
    const { service, repository } = rulesSetup();
    await service.deletePurchasingData(
      {
        supplierId: 'sup-1',
        targets: [
          { supplierItemId: 'si-1', siteId: 'site-1' },
          { supplierItemId: 'si-1', siteId: null },
        ],
      },
      'po-1',
    );
    expect(repository.deletePurchasingData).toHaveBeenCalledWith(['si-1'], 'po-1', 'site-1');
    expect(repository.deletePurchasingData).toHaveBeenCalledWith(['si-1'], 'po-1', null);
  });

  it('reads the table for the supplier items, site and purchasing org given', async () => {
    const { service, repository } = rulesSetup();
    await service.findPurchasingDataForTable(
      { supplierId: 'sup-1' },
      { siteId, purchasingOrgId: 'po-1' },
      tableState([equals('site', siteId)]),
      () => Promise.resolve(() => undefined),
    );
    expect(repository.findPurchasingDataForTable).toHaveBeenLastCalledWith(
      { supplierId: 'sup-1' },
      { siteId, purchasingOrgId: 'po-1' },
      expect.anything(),
    );
  });

  it('prices each row per its display unit too, through the units resolved for it', async () => {
    const { service, repository } = rulesSetup();
    const row = {
      inventoryItemId: 'item-1',
      uomId: 'can',
      displayUomId: 'ltr',
      unitPrice: 312500n,
      currencyCode: 'INR',
    };
    repository.findPurchasingDataForTable.mockResolvedValueOnce({
      result: [row, { ...row, uomId: 'ltr', unitPrice: 62000n }, { ...row, uomId: 'box' }],
      count: 3,
    });
    const litresPer: Record<string, Decimal> = { can: new Decimal(5), ltr: new Decimal(1) };
    const resolveUnitFactors = jest.fn().mockResolvedValue((_itemId: string, uomId: string) => litresPer[uomId]);

    const { result } = await service.findPurchasingDataForTable(
      { supplierId: 'sup-1' },
      { siteId, purchasingOrgId: 'po-1' },
      tableState([equals('site', siteId)]),
      resolveUnitFactors,
    );

    expect(resolveUnitFactors).toHaveBeenCalledWith(
      expect.arrayContaining([
        { inventoryItemId: 'item-1', uomId: 'can' },
        { inventoryItemId: 'item-1', uomId: 'ltr' },
      ]),
    );
    expect(result.map((dto) => dto.displayUnitPrice)).toEqual([
      { currency: 'INR', value: '625.00' },
      { currency: 'INR', value: '620.00' },
      null,
    ]);
  });
});

describe('SupplierItemsDomainService items of one of our own sites', () => {
  function serviceFor(supplyingSiteId: string | null) {
    const repository = {
      findSupplierById: jest.fn().mockResolvedValue({ id: 'supplier-1', supplyingSiteId }),
      findItemBySupplierInventoryItemAndUom: jest.fn().mockResolvedValue(undefined),
      findSupplierItemById: jest.fn().mockResolvedValue({ id: 'si-1', supplierId: 'supplier-1', uomId: 'strip' }),
      findUnit: jest.fn().mockResolvedValue({ symbol: 'strip', decimals: 0 }),
      findUomSymbol: jest.fn().mockResolvedValue('strip'),
      createSupplierItem: jest.fn().mockResolvedValue({ id: 'si-1' }),
      updateSupplierItem: jest.fn(),
    } as unknown as SupplierItemsDomainRepository;
    return new SupplierItemsDomainService(
      {} as PrimaryDatabaseService,
      repository,
      {} as SourcingRulesDomainRepository,
    );
  }
  const named = { inventoryItemId: 'item-1', uomId: 'strip', supplierItemCode: 'SVP-1', supplierItemName: 'Para 650' };

  it('refuses a supplier code or name on an item of one of our own sites, naming each field', async () => {
    const service = serviceFor('site-medchal');
    await expect(service.addItem('supplier-1', named, 'Paracetamol')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'No Supplier Code or Name',
        errors: [
          expect.objectContaining({ field: 'supplierItemCode' }),
          expect.objectContaining({ field: 'supplierItemName' }),
        ],
      }),
    });
    await expect(service.updateItem('supplier-1', 'si-1', { supplierItemName: 'Para 650' })).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'supplierItemName' })] }),
    });
  });

  it('takes them for an outside supplier, and neither for one of our own sites', async () => {
    await expect(serviceFor(null).addItem('supplier-1', named, 'Paracetamol')).resolves.toMatchObject({
      success: true,
    });
    await expect(
      serviceFor('site-medchal').addItem(
        'supplier-1',
        { inventoryItemId: 'item-1', uomId: 'strip', supplierItemCode: null, supplierItemName: null },
        'Paracetamol',
      ),
    ).resolves.toMatchObject({ success: true });
  });
});
