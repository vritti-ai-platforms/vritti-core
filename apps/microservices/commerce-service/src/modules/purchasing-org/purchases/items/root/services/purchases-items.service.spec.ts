import 'reflect-metadata';
import type { PurchaseCandidateRow } from '@domain/inventory-items/repositories/inventory-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { Logger } from '@nestjs/common';
import { FilterOperators } from '@vritti/api-sdk/conditions';
import { purchaseActivitySubject } from '@vritti/commerce-activities';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasesItemsService } from './purchases-items.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = { id: 'pur-1', purchaseNumber: 'PUR-2026-0142', status: 'OPEN', approvalStatus: 'APPROVED' };

const sites = [
  { siteId: 'site-1', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata', registrationId: null },
  { siteId: 'site-2', legalEntityId: 'le-b', currencyCode: 'OMR', timezone: 'Asia/Muscat', registrationId: null },
];

const headers = { orgId: 'org-1', userId: 'user-1' } as never;

// A candidate in tablets sold by the strip of 10: max 900, 200 on hand, 300 open on a PO — 400 short of its maximum
function candidate(overrides: Partial<PurchaseCandidateRow> = {}): PurchaseCandidateRow {
  return {
    id: 'item-1',
    name: 'Paracetamol 650mg',
    uomId: 'u-tab',
    displayUomId: 'u-strip',
    uomDecimals: 0,
    siteItemStatus: 'ACTIVE',
    replenishment: 'REORDER_POINT',
    reorderPoint: 360,
    safetyStock: 135,
    maxStock: 900,
    onHand: 200,
    inTransit: 0,
    onPoPrimaryQty: 300,
    requestedPrimaryQty: 0,
    committedPrimaryQty: 0,
    stockValue: 0n,
    locations: [],
    createdAt: new Date('2026-11-01T00:00:00Z'),
    updatedAt: new Date('2026-11-01T00:00:00Z'),
    ...overrides,
  } as PurchaseCandidateRow;
}

const units = [
  { uomId: 'u-tab', name: 'Tablet', symbol: 'tab', primaryUomQty: 1, uomQty: 1 },
  { uomId: 'u-strip', name: 'Strip', symbol: 'strip', primaryUomQty: 10, uomQty: 1 },
];

// The service over stubs: the candidates found, which of the missing ones the purchase already holds, and the insert
function setup(
  rows: PurchaseCandidateRow[],
  options: { held?: string[]; purchasingGroups?: Record<string, string> } = {},
) {
  const purchasesRepository = {
    findDetailOrThrow: jest.fn().mockResolvedValue(purchase),
    requireSiteOf: PurchasesDomainRepository.prototype.requireSiteOf,
    assertApproved: PurchasesDomainRepository.prototype.assertApproved,
    notApprovedDetail: PurchasesDomainRepository.prototype.notApprovedDetail,
    assertPurchasingGroupAllowed: PurchasesDomainRepository.prototype.assertPurchasingGroupAllowed,
    isPurchasingGroupAllowed: PurchasesDomainRepository.prototype.isPurchasingGroupAllowed,
    callerPurchasingGroupIds: PurchasesDomainRepository.prototype.callerPurchasingGroupIds,
  };
  const itemsService = {
    addMany: jest.fn().mockImplementation((_purchase, _siteId, lines: unknown[]) => Promise.resolve(lines)),
    setDefaultOrderDate: jest.fn(),
    assertCallersGroup: PurchaseItemsDomainService.prototype.assertCallersGroup,
  };
  const onPurchase = [
    { id: 'pi-1', siteId: 'site-1', inventoryItemName: 'Paracetamol', isCallersGroup: true, defaultOrderDate: null },
    {
      id: 'pi-2',
      siteId: 'site-2',
      inventoryItemName: 'Ibuprofen',
      isCallersGroup: true,
      defaultOrderDate: '2026-12-01',
    },
  ];
  const purchaseItemsRepository = {
    findManyOnPurchaseOrThrow: jest.fn().mockResolvedValue(onPurchase),
    lockOnPurchase: jest.fn().mockResolvedValue(onPurchase),
    findOnPurchaseItemIds: jest.fn().mockResolvedValue(options.held ?? []),
    findSiteItemGroups: jest.fn().mockResolvedValue(
      Object.entries(options.purchasingGroups ?? {}).map(([inventoryItemId, purchasingGroupId]) => ({
        inventoryItemId,
        purchasingGroupId,
      })),
    ),
  };
  const inventoryItemSitesRepository = {
    findPurchasingAtSite: jest.fn().mockResolvedValue(
      rows.map((row) => ({
        inventoryItemId: row.id,
        name: row.name,
        uomSymbol: 'tab',
        uomDecimals: row.uomDecimals,
        siteItemStatus: row.siteItemStatus,
      })),
    ),
  };
  const inventoryItemsService = {
    findPurchaseCandidatesForTable: jest.fn().mockResolvedValue({ result: rows, count: rows.length }),
    findAllowedUomIdsForItems: jest.fn().mockResolvedValue(new Map(rows.map((row) => [row.id, ['u-tab', 'u-strip']]))),
  };
  const uomConversionsService = {
    findUnitRatiosForItems: jest.fn().mockResolvedValue(new Map(rows.map((row) => [row.id, units]))),
    toDisplayUomQuantity: jest.fn().mockReturnValue(null),
  };
  const none = {} as never;
  const database = { runInTransaction: jest.fn((fn: () => Promise<unknown>) => fn()) };
  const purchasesAllocationsService = { followDefaultOrderDate: jest.fn().mockResolvedValue(2) };
  const activitiesService = { record: jest.fn() };
  const service = new PurchasesItemsService(
    database as never,
    purchasesRepository as never,
    itemsService as never,
    purchaseItemsRepository as never,
    none,
    inventoryItemSitesRepository as never,
    none,
    none,
    uomConversionsService as never,
    inventoryItemsService as never,
    {
      todayAt: () => '2026-12-15',
      assertOrderDateNotAhead: PurchaseOrderingService.prototype.assertOrderDateNotAhead,
    } as never,
    purchasesAllocationsService as never,
    none,
    activitiesService as never,
    none,
  );
  return {
    service,
    activitiesService,
    database,
    itemsService,
    inventoryItemsService,
    purchaseItemsRepository,
    purchasesAllocationsService,
    purchasesRepository,
    onPurchase,
  };
}

const table = { filters: { panel: [], context: [] }, sort: [], search: null, pagination: { limit: 50, offset: 0 } };

// The table state with a site picked in its context
function atSite(siteId: string) {
  return {
    ...table,
    filters: { panel: [], context: [{ field: 'site', operator: FilterOperators.EQUALS, value: siteId }] },
  } as never;
}

describe('PurchasesItemsService.findCandidatesForTable', () => {
  // Reads one row's suggested quantity off the table
  async function fillOf(row: PurchaseCandidateRow) {
    const { service } = setup([row]);
    const page = await service.findCandidatesForTable('pur-1', atSite('site-1'), sites, headers);
    return page.result[0];
  }

  it("reads the chosen site's candidates, the caller's purchasing groups first, valued in its legal entity's currency", async () => {
    const { service, inventoryItemsService } = setup([candidate({ stockValue: 1500n })]);
    const page = await service.findCandidatesForTable('pur-1', atSite('site-2'), sites, {
      ...(headers as object),
      purchasingGroupIds: 'pg-ph,pg-fm',
    } as never);
    expect(inventoryItemsService.findPurchaseCandidatesForTable).toHaveBeenCalledWith(
      { siteId: 'site-2', purchaseId: 'pur-1', purchasingGroupIds: ['pg-ph', 'pg-fm'] },
      table,
    );
    expect(page.result[0].stockValue.currency).toBe('OMR');
  });

  it('lists nothing until a site is picked in the table context', async () => {
    const { service, inventoryItemsService } = setup([candidate()]);
    await expect(service.findCandidatesForTable('pur-1', table as never, sites, headers)).resolves.toEqual({
      result: [],
      count: 0,
    });
    expect(inventoryItemsService.findPurchaseCandidatesForTable).not.toHaveBeenCalled();
  });

  it('refuses a site outside the purchasing organization', async () => {
    const { service } = setup([candidate()]);
    await expect(service.findCandidatesForTable('pur-1', atSite('site-9'), sites, headers)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Site Not Served' }),
    });
  });

  it('suggests filling up to the maximum less on hand and on order, in whole strips', async () => {
    // 900 − 195 − 300 = 405 short → 40 whole strips = 400 tablets, never past the maximum
    await expect(fillOf(candidate({ onHand: 195 }))).resolves.toMatchObject({
      upToMaxPrimaryQty: 405,
      onPoPrimaryQty: 300,
      fillPrimaryQty: 400,
    });
  });

  it('counts stock committed to our other sites as leaving', async () => {
    // 900 − (195 + 300 − 100) = 505 short → 50 whole strips = 500 tablets
    await expect(fillOf(candidate({ onHand: 195, committedPrimaryQty: 100 }))).resolves.toMatchObject({
      upToMaxPrimaryQty: 505,
      committedPrimaryQty: 100,
      fillPrimaryQty: 500,
    });
  });

  it('counts what other Open purchases still have to order, so the same need is not suggested twice', async () => {
    await expect(fillOf(candidate({ requestedPrimaryQty: 400 }))).resolves.toMatchObject({
      upToMaxPrimaryQty: 0,
      fillPrimaryQty: null,
    });
  });

  it('suggests nothing for an item without stock levels', async () => {
    await expect(fillOf(candidate({ replenishment: 'MANUAL', maxStock: null }))).resolves.toMatchObject({
      upToMaxPrimaryQty: null,
      fillPrimaryQty: null,
    });
  });
});

describe('PurchasesItemsService.bulkCreate', () => {
  it('gives every item added the batch needed-by and order dates, refusing an order date after today', async () => {
    const { service, itemsService } = setup([candidate()], { purchasingGroups: { 'item-1': 'pg-ph' } });
    const dto = {
      id: 'pur-1',
      siteId: 'site-1',
      items: [{ inventoryItemId: 'item-1', primaryQty: 500 }],
      neededBy: '2026-12-30',
      defaultOrderDate: '2026-01-05',
    };
    await service.bulkCreate(dto, sites, headers);
    expect(itemsService.addMany).toHaveBeenCalledWith(purchase, 'site-1', expect.any(Array), {
      neededBy: '2026-12-30',
      defaultOrderDate: '2026-01-05',
    });
    await expect(service.bulkCreate({ ...dto, defaultOrderDate: '2999-01-01' }, sites, headers)).rejects.toMatchObject({
      response: { label: 'Future Order Date' },
    });
  });

  it("adds each item for the site with the quantity sent, in its site item's purchasing group", async () => {
    const { service, itemsService } = setup([candidate(), candidate({ id: 'item-2', name: 'Dettol' })], {
      purchasingGroups: { 'item-1': 'pg-ph', 'item-2': 'pg-fm' },
    });
    await expect(
      service.bulkCreate(
        {
          id: 'pur-1',
          siteId: 'site-1',
          items: [
            { inventoryItemId: 'item-1', primaryQty: 500 },
            { inventoryItemId: 'item-2', primaryQty: 10 },
          ],
        },
        sites,
        headers,
      ),
    ).resolves.toEqual({ success: true, message: '2 items added to "PUR-2026-0142".', data: { added: 2 } });
    expect(itemsService.addMany).toHaveBeenCalledWith(
      purchase,
      'site-1',
      [
        {
          inventoryItemId: 'item-1',
          inventoryItemName: 'Paracetamol 650mg',
          primaryQty: 500,
          primaryUomSymbol: 'tab',
          purchasingGroupId: 'pg-ph',
        },
        {
          inventoryItemId: 'item-2',
          inventoryItemName: 'Dettol',
          primaryQty: 10,
          primaryUomSymbol: 'tab',
          purchasingGroupId: 'pg-fm',
        },
      ],
      { neededBy: null, defaultOrderDate: null },
    );
  });

  it("refuses a purchasing group the caller's assignment does not include", async () => {
    const { service, itemsService } = setup([candidate()]);
    await expect(
      service.bulkCreate(
        {
          id: 'pur-1',
          siteId: 'site-1',
          purchasingGroupId: 'pg-fm',
          items: [{ inventoryItemId: 'item-1', primaryQty: 500 }],
        },
        sites,
        { orgId: 'org-1', userId: 'user-1', purchasingGroupIds: 'pg-ph' } as never,
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Purchasing Group Not Yours' }) });
    expect(itemsService.addMany).not.toHaveBeenCalled();
  });

  it('refuses an item another desk buys at the site when the caller is limited to their own', async () => {
    const { service, itemsService } = setup([candidate(), candidate({ id: 'item-2', name: 'Dettol' })], {
      purchasingGroups: { 'item-1': 'pg-ph', 'item-2': 'pg-fm' },
    });
    await expect(
      service.bulkCreate(
        {
          id: 'pur-1',
          siteId: 'site-1',
          items: [
            { inventoryItemId: 'item-1', primaryQty: 500 },
            { inventoryItemId: 'item-2', primaryQty: 10 },
          ],
        },
        sites,
        { orgId: 'org-1', userId: 'user-1', purchasingGroupIds: 'pg-ph' } as never,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Items Need Attention',
        errors: [{ field: 'items.item-2', message: 'Bought by another desk' }],
      }),
    });
    expect(itemsService.addMany).not.toHaveBeenCalled();
  });

  it('refuses the whole add, naming every item that cannot be added and why', async () => {
    const { service, itemsService } = setup([candidate(), candidate({ id: 'item-2', siteItemStatus: 'BLOCKED' })], {
      held: ['item-3'],
    });
    await expect(
      service.bulkCreate(
        {
          id: 'pur-1',
          siteId: 'site-1',
          items: [
            { inventoryItemId: 'item-1', primaryQty: 2.5 },
            { inventoryItemId: 'item-2', primaryQty: 10 },
            { inventoryItemId: 'item-3', primaryQty: 10 },
            { inventoryItemId: 'item-4', primaryQty: 10 },
          ],
        },
        sites,
        headers,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Items Need Attention',
        errors: [
          { field: 'items.item-1', message: 'Whole tab only' },
          { field: 'items.item-2', message: 'Purchasing blocked' },
          { field: 'items.item-3', message: 'Already on this purchase for this site' },
          { field: 'items.item-4', message: 'Not carried at this site' },
        ],
      }),
    });
    expect(itemsService.addMany).not.toHaveBeenCalled();
  });

  it('refuses an item sent twice', async () => {
    const { service } = setup([candidate()]);
    await expect(
      service.bulkCreate(
        {
          id: 'pur-1',
          siteId: 'site-1',
          items: [
            { inventoryItemId: 'item-1', primaryQty: 10 },
            { inventoryItemId: 'item-1', primaryQty: 20 },
          ],
        },
        sites,
        headers,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ detail: 'Each item can be sent only once.' }),
    });
  });
});

describe('PurchasesItemsService.bulkSetDefaultOrderDate', () => {
  const dto = { id: 'pur-1', purchaseItemIds: ['pi-1', 'pi-2'], defaultOrderDate: '2026-12-05' };

  it('sets the date on the items and moves their allocations with it, in one transaction over the locked items', async () => {
    const {
      service,
      database,
      itemsService,
      purchaseItemsRepository,
      purchasesAllocationsService,
      activitiesService,
      onPurchase,
    } = setup([]);
    const result = await service.bulkSetDefaultOrderDate(dto, sites);
    expect(database.runInTransaction).toHaveBeenCalledTimes(1);
    expect(purchaseItemsRepository.lockOnPurchase).toHaveBeenCalledWith('pur-1', ['pi-1', 'pi-2']);
    expect(itemsService.setDefaultOrderDate).toHaveBeenCalledWith(purchase, ['pi-1', 'pi-2'], '2026-12-05');
    expect(purchasesAllocationsService.followDefaultOrderDate).toHaveBeenCalledWith(
      purchase,
      onPurchase.map((item) => ({ item, defaultOrderDate: '2026-12-05' })),
      sites,
    );
    expect(activitiesService.record).toHaveBeenCalledWith(purchaseActivitySubject('pur-1'), {
      action: 'purchase.items_order_date_set',
      params: { items: expect.any(Array), defaultOrderDate: '2026-12-05', movedAllocations: 2 },
    });
    expect(result.message).toBe('Default order date set on 2 items; 2 allocations moved with it.');
  });

  it('refuses setting an order date before the purchase is approved, writing nothing', async () => {
    const { service, database, purchasesRepository } = setup([]);
    purchasesRepository.findDetailOrThrow.mockResolvedValue({ ...purchase, approvalStatus: 'SUBMITTED' });
    await expect(service.bulkSetDefaultOrderDate(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Set Order Date' }),
    });
    expect(database.runInTransaction).not.toHaveBeenCalled();
  });

  it('refuses a date after today at an item site, writing nothing', async () => {
    const { service, database } = setup([]);
    await expect(
      service.bulkSetDefaultOrderDate({ ...dto, defaultOrderDate: '2026-12-16' }, sites),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Future Order Date',
        errors: [{ field: 'defaultOrderDate', message: "Order date can't be in the future" }],
      }),
    });
    expect(database.runInTransaction).not.toHaveBeenCalled();
  });

  it("refuses items of another desk's purchasing group", async () => {
    const { service, purchaseItemsRepository, database } = setup([]);
    purchaseItemsRepository.findManyOnPurchaseOrThrow.mockResolvedValue([
      { id: 'pi-1', siteId: 'site-1', inventoryItemName: 'Paracetamol', isCallersGroup: false },
    ]);
    await expect(service.bulkSetDefaultOrderDate(dto, sites)).rejects.toMatchObject({ status: 403 });
    expect(database.runInTransaction).not.toHaveBeenCalled();
  });
});
