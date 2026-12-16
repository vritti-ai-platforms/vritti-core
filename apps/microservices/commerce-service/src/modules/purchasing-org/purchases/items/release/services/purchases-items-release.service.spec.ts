import 'reflect-metadata';
import type { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type {
  PurchaseItemRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import type { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { OrderedScheduleLine } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import type { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import { type PurchaseRow, PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { AllocatedTransferLine } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  type DraftOrderPlan,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import {
  StockTransferOrderingService,
  type TransferDraftPlan,
} from '@/modules/site/purchase-ordering/services/stock-transfer-ordering.service';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchasesItemsReleaseService } from './purchases-items-release.service';

beforeAll(() => Logger.overrideLogger(false));

// Purchasing org PVS Central: Warehouse and Outlet 2 in LE A (INR), Outlet 3 in LE B (OMR)
const sites = [
  { siteId: 'site-1', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata' },
  { siteId: 'site-2', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata' },
  { siteId: 'site-3', legalEntityId: 'le-b', currencyCode: 'OMR', timezone: 'Asia/Muscat' },
];

const site = { sites, userId: 'user-1' };

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202611-0001',
    purchasingOrganizationId: 'po-org-1',
    purchasingGroupId: 'pg-ph',
    status: 'OPEN',
    quotationsRequired: false,
    minQuotations: 1,
    receivingClosedAt: null,
    ...overrides,
  }) as PurchaseRow;

const item = (id: string, overrides: Partial<PurchaseItemRow> = {}): PurchaseItemRow =>
  ({
    id,
    siteId: 'site-1',
    purchasingGroupId: 'pg-ph',
    inventoryItemId: `inv-${id}`,
    inventoryItemName: `Item ${id}`,
    primaryQty: 10,
    allocatedPrimaryQty: '10',
    releasedAt: null,
    ...overrides,
  }) as PurchaseItemRow;

const allocation = (
  id: string,
  itemId: string,
  overrides: Partial<OrderingAllocationRow> = {},
): OrderingAllocationRow =>
  ({
    id,
    purchaseItemId: itemId,
    purchasingOrganizationId: 'po-org-1',
    siteId: 'site-1',
    purchasingGroupId: 'pg-ph',
    inventoryItemId: `inv-${itemId}`,
    supplierId: 'sup-1',
    supplierName: 'Acme',
    purchaseType: 'STANDARD',
    currencyCode: 'INR',
    unitPrice: 100n,
    uomId: 'uom-1',
    ...overrides,
  }) as OrderingAllocationRow;

const snapshot = (overrides: Record<string, unknown> = {}) => ({
  isActive: true,
  isSupplierActive: true,
  purchasingBlocked: false,
  legalEntityId: 'le-a',
  hasLegalEntityRecord: true,
  purchaseType: 'STANDARD',
  ...overrides,
});

const plan = (overrides: Partial<DraftOrderPlan> = {}): DraftOrderPlan => ({
  siteId: 'site-1',
  supplierId: 'sup-1',
  purchasingGroupId: 'pg-ph',
  currencyCode: 'INR',
  fixedOrderDate: null,
  legalEntityId: 'le-a',
  leCurrencyCode: 'INR',
  draft: null,
  needsRate: false,
  allocationIds: ['alloc-1'],
  ...overrides,
});

const scheduleLine = (overrides: Partial<OrderedScheduleLine>): OrderedScheduleLine =>
  ({
    id: 'sl-1',
    purchaseItemAllocationId: 'alloc-1',
    purchaseOrderId: 'po-1',
    purchaseOrderItemId: 'line-1',
    poNumber: 'PO-202611-0001',
    poStatus: 'DRAFT',
    primaryUomQty: 10,
    cancelledPrimaryQty: 0,
    ...overrides,
  }) as OrderedScheduleLine;

interface SetupOptions {
  purchase?: PurchaseRow;
  items?: PurchaseItemRow[];
  allocations?: OrderingAllocationRow[];
  snapshots?: Record<string, ReturnType<typeof snapshot> | undefined>;
  blocked?: string[];
  unsourced?: Set<string>;
  quoting?: Map<string, number>;
  plans?: DraftOrderPlan[];
  transferPlans?: TransferDraftPlan[];
  scheduleLines?: OrderedScheduleLine[];
  transferLines?: AllocatedTransferLine[];
  suppliedItems?: { inventoryItemId: string; siteItemStatus: 'ACTIVE' | 'BLOCKED' | null }[];
}

// An internal supplier: the Kompally Warehouse (site-9) supplying by stock transfer
const internal = (id: string, itemId: string, overrides: Partial<OrderingAllocationRow> = {}): OrderingAllocationRow =>
  allocation(id, itemId, {
    supplierId: 'sup-wh',
    supplierName: 'Kompally Warehouse',
    purchaseType: 'STOCK_TRANSFER',
    unitPrice: null,
    supplyingSiteId: 'site-9',
    supplyingLegalEntityId: 'le-a',
    ...overrides,
  });

const transferLine = (overrides: Partial<AllocatedTransferLine> = {}): AllocatedTransferLine => ({
  id: 'sti-1',
  stockTransferId: 'st-1',
  purchaseItemAllocationId: 'alloc-1',
  stockQty: 10,
  cancelledStockQty: 0,
  transferNumber: 'ST-202612-0001',
  status: 'DRAFT',
  issuedQty: 0,
  ...overrides,
});

function setup(options: SetupOptions = {}) {
  const purchasesRepository = {
    findDetailOrThrow: jest.fn().mockResolvedValue(options.purchase ?? purchase()),
    assertOpen: PurchasesDomainRepository.prototype.assertOpen,
    requireSiteOf: PurchasesDomainRepository.prototype.requireSiteOf,
  };
  const purchaseItemsRepository = {
    findManyOnPurchaseOrThrow: jest.fn().mockResolvedValue(options.items ?? [item('pi-1')]),
  };
  const itemsService = { release: jest.fn(), unrelease: jest.fn(), assertCallersGroup: jest.fn() };
  const allocationsService = {
    findForOrdering: jest.fn().mockResolvedValue(options.allocations ?? [allocation('alloc-1', 'pi-1')]),
    orderDayOf: PurchaseItemAllocationsDomainService.prototype.orderDayOf,
  };
  const scheduleLinesService = { findForPurchase: jest.fn().mockResolvedValue(options.scheduleLines ?? []) };
  const supplierTermsService = {
    findPurchasingSnapshot: jest.fn((supplierId: string, siteId: string) => {
      const key = `${supplierId}@${siteId}`;
      if (options.snapshots && key in options.snapshots) return Promise.resolve(options.snapshots[key]);
      if (options.snapshots && supplierId in options.snapshots) return Promise.resolve(options.snapshots[supplierId]);
      return Promise.resolve(snapshot({ legalEntityId: sites.find((one) => one.siteId === siteId)?.legalEntityId }));
    }),
    purchasableProblemOf: SupplierTermsDomainService.prototype.purchasableProblemOf,
  };
  const supplierQuotationsService = {
    countQuotingSuppliersByItem: jest.fn().mockResolvedValue(options.quoting ?? new Map()),
  };
  const inventoryItemSitesRepository = {
    findBlockedItemIds: jest.fn().mockResolvedValue(options.blocked ?? []),
    canPurchaseAtSite: jest.fn(),
    findPurchasingAtSite: jest.fn((inventoryItemIds: string[]) =>
      Promise.resolve(
        options.suppliedItems ??
          inventoryItemIds.map((inventoryItemId) => ({ inventoryItemId, siteItemStatus: 'ACTIVE' })),
      ),
    ),
  };
  const purchasingRulesService = {
    findUnsourcedItemIds: jest.fn().mockResolvedValue(options.unsourced ?? new Set()),
    assertSourced: jest.fn(),
  };
  const orderingService = {
    ordersFirst: PurchaseOrderingService.prototype.ordersFirst,
    todayAt: PurchaseOrderingService.prototype.todayAt,
    assertRatesGiven: jest.fn(PurchaseOrderingService.prototype.assertRatesGiven),
    ratesInto: PurchaseOrderingService.prototype.ratesInto,
    planDrafts: jest.fn().mockResolvedValue(options.plans ?? []),
    addAllocations: jest.fn().mockResolvedValue([]),
    removeScheduleLines: jest.fn().mockResolvedValue({ purchaseOrderItemIds: [], deletedOrderNumbers: [] }),
  };
  const transferOrderingService = {
    transfersStock: StockTransferOrderingService.prototype.transfersStock,
    isPastDraft: StockTransferOrderingService.prototype.isPastDraft,
    planDrafts: jest.fn().mockResolvedValue(options.transferPlans ?? []),
    addAllocations: jest.fn().mockResolvedValue([]),
    findAllocatedLines: jest.fn().mockResolvedValue(options.transferLines ?? []),
    removeDraftLines: jest.fn().mockResolvedValue({ transferIds: [], deletedTransferNumbers: [] }),
  };
  const service = new PurchasesItemsReleaseService(
    { runInTransaction: jest.fn((fn: () => unknown) => fn()) } as unknown as PrimaryDatabaseService,
    purchasesRepository as unknown as PurchasesDomainRepository,
    purchaseItemsRepository as unknown as PurchaseItemsDomainRepository,
    itemsService as unknown as PurchaseItemsDomainService,
    allocationsService as unknown as PurchaseItemAllocationsDomainService,
    scheduleLinesService as unknown as PurchaseOrderScheduleLinesDomainService,
    supplierTermsService as unknown as SupplierTermsDomainService,
    supplierQuotationsService as unknown as SupplierQuotationsDomainService,
    inventoryItemSitesRepository as unknown as InventoryItemSitesDomainRepository,
    purchasingRulesService as unknown as PurchasingRulesService,
    orderingService as unknown as PurchaseOrderingService,
    transferOrderingService as unknown as StockTransferOrderingService,
  );
  return {
    service,
    itemsService,
    orderingService,
    transferOrderingService,
    supplierQuotationsService,
    purchasingRulesService,
    inventoryItemSitesRepository,
    purchasesRepository,
    purchaseItemsRepository,
    allocationsService,
  };
}

const refused = (field: string, message: string) => ({
  response: expect.objectContaining({
    label: 'Items Need Attention',
    errors: [expect.objectContaining({ field, message: expect.stringContaining(message) })],
  }),
});

describe('PurchasesItemsReleaseService.release', () => {
  it.each([
    ['an item already released', { items: [item('pi-1', { releasedAt: new Date() })] }, 'Already released'],
    ['an item not fully allocated', { items: [item('pi-1', { allocatedPrimaryQty: '4' })] }, 'Not fully allocated'],
    ['an item the site blocked', { blocked: ['inv-pi-1'] }, 'Purchasing blocked at its site'],
    [
      'an item short of quotations',
      { purchase: purchase({ quotationsRequired: true, minQuotations: 2 }), quoting: new Map([['pi-1', 1]]) },
      'Fewer than 2 posted quotations',
    ],
    [
      'a supplier not purchasable',
      { snapshots: { 'sup-1': snapshot({ purchasingBlocked: true }) } },
      'Acme: Supplier blocked from purchasing',
    ],
    ['an item not set up for the supplier', { unsourced: new Set(['inv-pi-1']) }, "Not one of Acme's items"],
    [
      "a supplier not enrolled in the item site's legal entity",
      { snapshots: { 'sup-1': snapshot({ hasLegalEntityRecord: false }) } },
      'Acme is not enrolled in the legal entity of its site',
    ],
    [
      'an unpriced allocation of an ordering type',
      { allocations: [allocation('alloc-1', 'pi-1', { unitPrice: null })] },
      'Unpriced for Acme',
    ],
  ])('refuses %s naming the item', async (_name, options, message) => {
    const { service, itemsService, orderingService } = setup(options as SetupOptions);

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site)).rejects.toMatchObject(
      refused('itemIds.pi-1', message),
    );
    expect(itemsService.release).not.toHaveBeenCalled();
    expect(orderingService.addAllocations).not.toHaveBeenCalled();
  });

  it("checks sourcing on each allocation's order date and counts quotations on each item's order day", async () => {
    const { service, purchasingRulesService, supplierQuotationsService } = setup({
      purchase: purchase({ quotationsRequired: true, minQuotations: 1 }),
      items: [
        item('pi-1', { defaultOrderDate: '2026-12-01', neededBy: '2027-01-10' }),
        item('pi-2', { defaultOrderDate: null, neededBy: '2027-01-10' }),
      ],
      allocations: [
        allocation('alloc-1', 'pi-1', { orderDate: '2026-11-28', neededBy: '2027-01-10' }),
        allocation('alloc-2', 'pi-2', { orderDate: null, neededBy: '2027-01-10' }),
      ],
      quoting: new Map([
        ['pi-1', 1],
        ['pi-2', 1],
      ]),
    } as SetupOptions);

    await service.release({ id: 'pur-1', itemIds: ['pi-1', 'pi-2'] }, site);

    expect(purchasingRulesService.findUnsourcedItemIds).toHaveBeenCalledWith('sup-1', 'site-1', [
      { inventoryItemId: 'inv-pi-1', onDate: '2026-11-28' },
      { inventoryItemId: 'inv-pi-2', onDate: '2027-01-10' },
    ]);
    expect(supplierQuotationsService.countQuotingSuppliersByItem.mock.calls).toEqual([
      ['pur-1', ['pi-1'], '2026-12-01'],
      ['pur-1', ['pi-2'], '2027-01-10'],
    ]);
    expect(purchasingRulesService.assertSourced).toHaveBeenCalledWith(
      'sup-1',
      'site-1',
      [
        { inventoryItemId: 'inv-pi-1', uomId: 'uom-1', onDate: '2026-11-28' },
        { inventoryItemId: 'inv-pi-2', uomId: 'uom-1', onDate: '2027-01-10' },
      ],
      'itemIds',
    );
  });

  it('lets a direct purchase allocation stay unpriced', async () => {
    const { service, itemsService } = setup({
      allocations: [allocation('alloc-1', 'pi-1', { unitPrice: null, purchaseType: 'DIRECT_PURCHASE' })],
      snapshots: { 'sup-1': snapshot({ purchaseType: 'DIRECT_PURCHASE' }) },
    });

    await service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site);

    expect(itemsService.release).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }), ['pi-1'], 'user-1');
  });

  it('stamps the items and orders only allocations of types that order first; direct types wait', async () => {
    const standard = allocation('alloc-1', 'pi-1');
    const direct = allocation('alloc-2', 'pi-2', {
      supplierId: 'sup-2',
      supplierName: 'Beta',
      purchaseType: 'DIRECT_RECEIPT',
    });
    const { service, itemsService, orderingService } = setup({
      items: [item('pi-1'), item('pi-2')],
      allocations: [standard, direct],
      snapshots: { 'sup-2': snapshot({ purchaseType: 'DIRECT_RECEIPT' }) },
    });
    orderingService.addAllocations.mockResolvedValue([
      {
        id: 'po-1',
        poNumber: 'PO-202611-0001',
        siteId: 'site-1',
        supplierId: 'sup-1',
        purchasingGroupId: 'pg-ph',
        currencyCode: 'INR',
        isNew: true,
      },
    ]);

    const result = await service.release({ id: 'pur-1', itemIds: ['pi-1', 'pi-2'] }, site);

    expect(itemsService.release).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'pur-1' }),
      ['pi-1', 'pi-2'],
      'user-1',
    );
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [standard],
      expect.objectContaining({ siteId: 'site-1', legalEntityId: 'le-a', leCurrencyCode: 'INR' }),
    );
    expect(result.message).toContain('PO-202611-0001 (new)');
    expect(result.message).toContain('1 item wait to be received directly');
  });

  it('puts allocations to our own sites on draft stock transfers and the rest on draft POs, each at its site', async () => {
    const standard = allocation('alloc-1', 'pi-1');
    const transfer = internal('alloc-2', 'pi-2');
    const { service, orderingService, transferOrderingService } = setup({
      items: [item('pi-1'), item('pi-2')],
      allocations: [standard, transfer],
      snapshots: { 'sup-wh': snapshot({ purchaseType: 'STOCK_TRANSFER', hasLegalEntityRecord: false }) },
    });
    transferOrderingService.addAllocations.mockResolvedValue([
      {
        id: 'st-1',
        transferNumber: 'ST-202612-0001',
        siteId: 'site-1',
        supplierId: 'sup-wh',
        purchasingGroupId: 'pg-ph',
        isNew: true,
      },
    ]);

    const result = await service.release({ id: 'pur-1', itemIds: ['pi-1', 'pi-2'] }, site);

    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [standard],
      expect.objectContaining({ siteId: 'site-1' }),
    );
    expect(transferOrderingService.addAllocations).toHaveBeenCalledWith(
      [transfer],
      expect.objectContaining({ siteId: 'site-1', legalEntityId: 'le-a' }),
    );
    expect(result.message).toContain('On draft stock transfer ST-202612-0001 (new).');
  });

  it('refuses a transfer from a site that no longer carries the item, or has blocked it', async () => {
    const { service, transferOrderingService } = setup({
      items: [item('pi-1'), item('pi-2')],
      allocations: [internal('alloc-1', 'pi-1'), internal('alloc-2', 'pi-2')],
      snapshots: { 'sup-wh': snapshot({ purchaseType: 'STOCK_TRANSFER', hasLegalEntityRecord: false }) },
      suppliedItems: [
        { inventoryItemId: 'inv-pi-1', siteItemStatus: null },
        { inventoryItemId: 'inv-pi-2', siteItemStatus: 'BLOCKED' },
      ],
    });

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1', 'pi-2'] }, site)).rejects.toMatchObject({
      response: {
        errors: [
          { field: 'itemIds.pi-1', message: 'Kompally Warehouse no longer carries it' },
          { field: 'itemIds.pi-2', message: 'Blocked at Kompally Warehouse' },
        ],
      },
    });
    expect(transferOrderingService.addAllocations).not.toHaveBeenCalled();
  });

  it('requires a rate for each currency whose new draft is not in the legal entity currency', async () => {
    const plans: DraftOrderPlan[] = [
      plan({ currencyCode: 'USD', needsRate: true }),
      plan({
        supplierId: 'sup-2',
        currencyCode: 'EUR',
        draft: { id: 'po-9', poNumber: 'PO-9' },
        allocationIds: ['alloc-2'],
      }),
    ];
    const { service, orderingService, itemsService } = setup({ plans });

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Exchange Rate Required' }),
    });
    expect(orderingService.assertRatesGiven).toHaveBeenCalledWith(['USD'], new Map(), 'INR');
    expect(itemsService.release).not.toHaveBeenCalled();
  });

  it('accepts the rate it was given for a new foreign draft', async () => {
    const plans: DraftOrderPlan[] = [plan({ currencyCode: 'USD', needsRate: true })];
    const { service, orderingService } = setup({ plans });

    await service.release(
      { id: 'pur-1', itemIds: ['pi-1'], exchangeRates: [{ currencyCode: 'USD', rate: 83.25 }] },
      site,
    );

    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ exchangeRates: new Map([['USD', 83.25]]) }),
    );
  });

  it('orders three items for three sites of two legal entities each at its own site, in its own legal entity', async () => {
    const allocations = [
      allocation('alloc-1', 'pi-1', { siteId: 'site-1' }),
      allocation('alloc-2', 'pi-2', { siteId: 'site-2' }),
      allocation('alloc-3', 'pi-3', { siteId: 'site-3', currencyCode: 'OMR' }),
    ];
    const { service, orderingService } = setup({
      items: [item('pi-1'), item('pi-2', { siteId: 'site-2' }), item('pi-3', { siteId: 'site-3' })],
      allocations,
    });

    await service.release({ id: 'pur-1', itemIds: ['pi-1', 'pi-2', 'pi-3'] }, site);

    expect(orderingService.addAllocations).toHaveBeenCalledTimes(3);
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [allocations[0]],
      expect.objectContaining({ siteId: 'site-1', legalEntityId: 'le-a', leCurrencyCode: 'INR' }),
    );
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [allocations[1]],
      expect.objectContaining({ siteId: 'site-2', legalEntityId: 'le-a', leCurrencyCode: 'INR' }),
    );
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [allocations[2]],
      expect.objectContaining({ siteId: 'site-3', legalEntityId: 'le-b', leCurrencyCode: 'OMR' }),
    );
  });

  it("checks a supplier's terms at each item's site with the site's legal entity", async () => {
    const { service } = setup({
      items: [item('pi-1', { siteId: 'site-3' })],
      allocations: [allocation('alloc-1', 'pi-1', { siteId: 'site-3' })],
      snapshots: { 'sup-1@site-3': snapshot({ legalEntityId: 'le-b', hasLegalEntityRecord: false }) },
    });

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site)).rejects.toMatchObject(
      refused('itemIds.pi-1', 'Acme is not enrolled in the legal entity of its site'),
    );
  });

  it('takes a rate given for one legal entity currency only for that currency', async () => {
    const plans: DraftOrderPlan[] = [
      plan({ siteId: 'site-3', currencyCode: 'USD', legalEntityId: 'le-b', leCurrencyCode: 'OMR', needsRate: true }),
    ];
    const { service, orderingService } = setup({
      items: [item('pi-1', { siteId: 'site-3' })],
      allocations: [allocation('alloc-1', 'pi-1', { siteId: 'site-3', currencyCode: 'USD' })],
      snapshots: { 'sup-1@site-3': snapshot({ legalEntityId: 'le-b' }) },
      plans,
    });

    await expect(
      service.release(
        {
          id: 'pur-1',
          itemIds: ['pi-1'],
          exchangeRates: [{ currencyCode: 'USD', toCurrencyCode: 'INR', rate: 83.25 }],
        },
        site,
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Exchange Rate Required' }) });
    expect(orderingService.assertRatesGiven).toHaveBeenCalledWith(['USD'], new Map(), 'OMR');
  });

  it("refuses an item of a purchasing group outside the caller's groups", async () => {
    const { service, itemsService } = setup({ items: [item('pi-1', { purchasingGroupId: 'pg-fm' })] });

    await expect(
      service.release({ id: 'pur-1', itemIds: ['pi-1'] }, { ...site, purchasingGroupIds: 'pg-ph' }),
    ).rejects.toMatchObject(refused('itemIds.pi-1', 'Its purchasing group is not one of yours'));
    expect(itemsService.release).not.toHaveBeenCalled();
  });

  it('refuses a purchase closed for receiving', async () => {
    const { service } = setup({ purchase: purchase({ receivingClosedAt: new Date() }) });

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Release' }),
    });
  });
});

describe('PurchasesItemsReleaseService.releaseAcrossPurchases', () => {
  // Two purchases, each with one item allocated to the same supplier, the second's item for another site
  function twoPurchases(secondItem: PurchaseItemRow = item('pi-2', { siteId: 'site-2' })) {
    const context = setup();
    const purchases: Record<string, PurchaseRow> = {
      'pur-1': purchase(),
      'pur-2': purchase({ id: 'pur-2', purchaseNumber: 'PUR-202611-0002' }),
    };
    context.purchasesRepository.findDetailOrThrow.mockImplementation((id: string) => Promise.resolve(purchases[id]));
    context.purchaseItemsRepository.findManyOnPurchaseOrThrow.mockImplementation((purchaseId: string) =>
      Promise.resolve(purchaseId === 'pur-1' ? [item('pi-1')] : [secondItem]),
    );
    context.allocationsService.findForOrdering.mockImplementation(({ purchaseId }: { purchaseId: string }) =>
      Promise.resolve(
        purchaseId === 'pur-1'
          ? [allocation('alloc-1', 'pi-1')]
          : [allocation('alloc-2', 'pi-2', { siteId: secondItem.siteId })],
      ),
    );
    return context;
  }

  const groups = [
    { id: 'pur-1', itemIds: ['pi-1'] },
    { id: 'pur-2', itemIds: ['pi-2'] },
  ];

  it('refuses the whole release when an item of any purchase cannot go', async () => {
    const { service, itemsService, orderingService } = twoPurchases(item('pi-2', { allocatedPrimaryQty: '4' }));

    await expect(service.releaseAcrossPurchases(groups, undefined, site)).rejects.toMatchObject(
      refused('itemIds.pi-2', 'Not fully allocated'),
    );
    expect(itemsService.release).not.toHaveBeenCalled();
    expect(orderingService.addAllocations).not.toHaveBeenCalled();
  });

  it("stamps each purchase's items and orders at each item's site", async () => {
    const { service, itemsService, orderingService } = twoPurchases();

    const result = await service.releaseAcrossPurchases(groups, undefined, site);

    expect(itemsService.release).toHaveBeenCalledTimes(2);
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'alloc-1' })],
      expect.objectContaining({ siteId: 'site-1' }),
    );
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'alloc-2' })],
      expect.objectContaining({ siteId: 'site-2' }),
    );
    expect(result.message).toContain('2 items released on 2 purchases.');
  });
});

describe('PurchasesItemsReleaseService.unrelease', () => {
  const released = item('pi-1', { releasedAt: new Date() });

  it('refuses an item one of whose schedule lines is on a PO past its draft', async () => {
    const { service, orderingService, itemsService } = setup({
      items: [released],
      scheduleLines: [scheduleLine({ poStatus: 'SENT' })],
    });

    await expect(service.unrelease({ id: 'pur-1', itemIds: ['pi-1'] })).rejects.toMatchObject(
      refused('itemIds.pi-1', 'On PO-202611-0001 past its draft'),
    );
    expect(orderingService.removeScheduleLines).not.toHaveBeenCalled();
    expect(itemsService.unrelease).not.toHaveBeenCalled();
  });

  it('ignores schedule lines fully cancelled or on cancelled POs', async () => {
    const { service, itemsService } = setup({
      items: [released],
      scheduleLines: [
        scheduleLine({ id: 'sl-1', poStatus: 'SENT', cancelledPrimaryQty: 10 }),
        scheduleLine({ id: 'sl-2', poStatus: 'CANCELLED' }),
      ],
    });

    await service.unrelease({ id: 'pur-1', itemIds: ['pi-1'] });

    expect(itemsService.unrelease).toHaveBeenCalled();
  });

  it('refuses an item that is not released', async () => {
    const { service } = setup({ items: [item('pi-1')] });

    await expect(service.unrelease({ id: 'pur-1', itemIds: ['pi-1'] })).rejects.toMatchObject(
      refused('itemIds.pi-1', 'Not released'),
    );
  });

  it('refuses an item whose transfer line is already requested, but not one whose line was cancelled', async () => {
    const { service, transferOrderingService, itemsService } = setup({
      items: [released, item('pi-2', { releasedAt: new Date() })],
      allocations: [internal('alloc-1', 'pi-1'), internal('alloc-2', 'pi-2')],
      transferLines: [
        transferLine({ status: 'REQUESTED' }),
        transferLine({ id: 'sti-2', purchaseItemAllocationId: 'alloc-2', status: 'REQUESTED', cancelledStockQty: 10 }),
      ],
    });

    await expect(service.unrelease({ id: 'pur-1', itemIds: ['pi-1', 'pi-2'] })).rejects.toMatchObject({
      response: { errors: [{ field: 'itemIds.pi-1', message: 'On ST-202612-0001, already requested' }] },
    });
    expect(transferOrderingService.removeDraftLines).not.toHaveBeenCalled();
    expect(itemsService.unrelease).not.toHaveBeenCalled();
  });

  it('takes draft transfer lines off their transfers and names a draft left empty', async () => {
    const lines = [transferLine()];
    const { service, transferOrderingService, itemsService } = setup({
      items: [released],
      allocations: [internal('alloc-1', 'pi-1')],
      transferLines: lines,
    });
    transferOrderingService.removeDraftLines.mockResolvedValue({
      transferIds: ['st-1'],
      deletedTransferNumbers: ['ST-202612-0001'],
    });

    const result = await service.unrelease({ id: 'pur-1', itemIds: ['pi-1'] });

    expect(transferOrderingService.findAllocatedLines).toHaveBeenCalledWith(['alloc-1']);
    expect(transferOrderingService.removeDraftLines).toHaveBeenCalledWith(lines);
    expect(itemsService.unrelease).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }), ['pi-1']);
    expect(result.message).toContain('Draft stock transfer ST-202612-0001 left empty and deleted.');
  });

  it('takes the draft schedule lines off their POs and clears the release', async () => {
    const draft = scheduleLine({ poStatus: 'DRAFT' });
    const other = scheduleLine({ id: 'sl-9', purchaseItemAllocationId: 'alloc-9' });
    const { service, orderingService, itemsService } = setup({
      items: [released],
      scheduleLines: [draft, other],
    });

    await service.unrelease({ id: 'pur-1', itemIds: ['pi-1'] });

    expect(orderingService.removeScheduleLines).toHaveBeenCalledWith([draft]);
    expect(itemsService.unrelease).toHaveBeenCalledWith(expect.objectContaining({ id: 'pur-1' }), ['pi-1']);
  });
});

describe('PurchasesItemsReleaseService.findReleasePreview', () => {
  it('shows a draft stock transfer joined or made for allocations to our own sites', async () => {
    const { service, transferOrderingService } = setup({
      items: [item('pi-1')],
      allocations: [internal('alloc-1', 'pi-1')],
      snapshots: { 'sup-wh': snapshot({ purchaseType: 'STOCK_TRANSFER', hasLegalEntityRecord: false }) },
      transferPlans: [
        {
          siteId: 'site-1',
          supplierId: 'sup-wh',
          supplyingSiteId: 'site-9',
          purchasingGroupId: 'pg-ph',
          draft: { id: 'st-1', transferNumber: 'ST-202612-0001' },
          allocationIds: ['alloc-1'],
        },
      ],
    });

    const preview = await service.findReleasePreview({ id: 'pur-1', itemIds: ['pi-1'] }, site);

    expect(transferOrderingService.planDrafts).toHaveBeenCalledWith([expect.objectContaining({ id: 'alloc-1' })]);
    expect(preview.drafts).toEqual([
      {
        kind: 'STOCK_TRANSFER',
        siteId: 'site-1',
        supplierId: 'sup-wh',
        supplierName: 'Kompally Warehouse',
        supplyingSiteId: 'site-9',
        purchasingGroupId: 'pg-ph',
        stockTransferId: 'st-1',
        transferNumber: 'ST-202612-0001',
        isNew: false,
        itemIds: ['pi-1'],
      },
    ]);
    expect(preview.blockers).toEqual([]);
  });

  it('shows the drafts joined or made, the rates needed, the items that wait and the blockers', async () => {
    const plans: DraftOrderPlan[] = [
      plan({ draft: { id: 'po-1', poNumber: 'PO-202611-0001' } }),
      plan({ supplierId: 'sup-3', currencyCode: 'USD', needsRate: true, allocationIds: ['alloc-3'] }),
    ];
    const { service } = setup({
      items: [item('pi-1'), item('pi-2'), item('pi-3', { allocatedPrimaryQty: '2' })],
      allocations: [
        allocation('alloc-1', 'pi-1'),
        allocation('alloc-2', 'pi-2', { supplierId: 'sup-2', purchaseType: 'DIRECT_RECEIPT' }),
        allocation('alloc-3', 'pi-3', { supplierId: 'sup-3', supplierName: 'Gamma', currencyCode: 'USD' }),
      ],
      plans,
    });

    const preview = await service.findReleasePreview({ id: 'pur-1', itemIds: ['pi-1', 'pi-2', 'pi-3'] }, site);

    expect(preview.drafts).toEqual([
      expect.objectContaining({ supplierName: 'Acme', poNumber: 'PO-202611-0001', isNew: false, itemIds: ['pi-1'] }),
      expect.objectContaining({
        supplierName: 'Gamma',
        poNumber: null,
        isNew: true,
        needsRate: true,
        itemIds: ['pi-3'],
      }),
    ]);
    expect(preview.ratesNeeded).toEqual([{ currencyCode: 'USD', toCurrencyCode: 'INR' }]);
    expect(preview.waitingItemIds).toEqual(['pi-2']);
    expect(preview.blockers).toEqual([{ itemId: 'pi-3', problems: ['Not fully allocated'], missingLegalEntities: [] }]);
  });

  it("names the supplier and the legal entity a release is refused for, and each draft's site and legal entity", async () => {
    const plans: DraftOrderPlan[] = [plan({ siteId: 'site-3', legalEntityId: 'le-b', leCurrencyCode: 'OMR' })];
    const { service } = setup({
      items: [item('pi-1', { siteId: 'site-3' })],
      allocations: [allocation('alloc-1', 'pi-1', { siteId: 'site-3' })],
      snapshots: { 'sup-1@site-3': snapshot({ legalEntityId: 'le-b', hasLegalEntityRecord: false }) },
      plans,
    });

    const preview = await service.findReleasePreview({ id: 'pur-1', itemIds: ['pi-1'] }, site);

    expect(preview.drafts).toEqual([expect.objectContaining({ siteId: 'site-3', legalEntityId: 'le-b' })]);
    expect(preview.blockers).toEqual([
      {
        itemId: 'pi-1',
        problems: ['Acme is not enrolled in the legal entity of its site'],
        missingLegalEntities: [{ supplierId: 'sup-1', supplierName: 'Acme', legalEntityId: 'le-b' }],
      },
    ]);
  });
});
