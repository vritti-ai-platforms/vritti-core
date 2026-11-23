import 'reflect-metadata';
import type { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import type { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type {
  PurchaseItemRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import type { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { OrderedScheduleLine } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import type { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import { type PurchaseRow, PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  type DraftOrderPlan,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchasesItemsReleaseService } from './purchases-items-release.service';

beforeAll(() => Logger.overrideLogger(false));

const site = { leCurrencyCode: 'INR', userId: 'user-1' };

const purchase = (overrides: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({
    id: 'pur-1',
    purchaseNumber: 'PUR-202611-0001',
    siteId: 'site-1',
    status: 'OPEN',
    quotationsRequired: false,
    minQuotations: 1,
    receivingClosedAt: null,
    ...overrides,
  }) as PurchaseRow;

const item = (id: string, overrides: Partial<PurchaseItemRow> = {}): PurchaseItemRow =>
  ({
    id,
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
  purchaseType: 'STANDARD',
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
  scheduleLines?: OrderedScheduleLine[];
}

function setup(options: SetupOptions = {}) {
  const purchasesRepository = {
    findDetailOrThrow: jest.fn().mockResolvedValue(options.purchase ?? purchase()),
    assertOpen: PurchasesDomainRepository.prototype.assertOpen,
  };
  const purchaseItemsRepository = {
    findManyOnPurchaseOrThrow: jest.fn().mockResolvedValue(options.items ?? [item('pi-1')]),
  };
  const itemsService = { release: jest.fn(), unrelease: jest.fn() };
  const allocationsService = {
    findForOrdering: jest.fn().mockResolvedValue(options.allocations ?? [allocation('alloc-1', 'pi-1')]),
  };
  const scheduleLinesService = { findForPurchase: jest.fn().mockResolvedValue(options.scheduleLines ?? []) };
  const supplierEnrollmentsService = {
    findPurchasingSnapshot: jest.fn((supplierId: string) =>
      Promise.resolve(
        options.snapshots && supplierId in options.snapshots ? options.snapshots[supplierId] : snapshot(),
      ),
    ),
    purchasableProblemOf: SupplierEnrollmentsDomainService.prototype.purchasableProblemOf,
  };
  const supplierQuotationsService = {
    countQuotingSuppliersByItem: jest.fn().mockResolvedValue(options.quoting ?? new Map()),
  };
  const inventoryItemSitesRepository = {
    findBlockedItemIds: jest.fn().mockResolvedValue(options.blocked ?? []),
    canPurchaseAtSite: jest.fn(),
  };
  const purchasingRulesService = {
    findUnsourcedItemIds: jest.fn().mockResolvedValue(options.unsourced ?? new Set()),
    assertSourced: jest.fn(),
  };
  const orderingService = {
    ordersFirst: PurchaseOrderingService.prototype.ordersFirst,
    todayAt: PurchaseOrderingService.prototype.todayAt,
    assertRatesGiven: jest.fn(PurchaseOrderingService.prototype.assertRatesGiven),
    planDrafts: jest.fn().mockResolvedValue(options.plans ?? []),
    addAllocations: jest.fn().mockResolvedValue([]),
    removeScheduleLines: jest.fn().mockResolvedValue({ purchaseOrderItemIds: [], deletedOrderNumbers: [] }),
  };
  const service = new PurchasesItemsReleaseService(
    { runInTransaction: jest.fn((fn: () => unknown) => fn()) } as unknown as PrimaryDatabaseService,
    purchasesRepository as unknown as PurchasesDomainRepository,
    purchaseItemsRepository as unknown as PurchaseItemsDomainRepository,
    itemsService as unknown as PurchaseItemsDomainService,
    allocationsService as unknown as PurchaseItemAllocationsDomainService,
    scheduleLinesService as unknown as PurchaseOrderScheduleLinesDomainService,
    supplierEnrollmentsService as unknown as SupplierEnrollmentsDomainService,
    supplierQuotationsService as unknown as SupplierQuotationsDomainService,
    inventoryItemSitesRepository as unknown as InventoryItemSitesDomainRepository,
    purchasingRulesService as unknown as PurchasingRulesService,
    orderingService as unknown as PurchaseOrderingService,
  );
  return {
    service,
    itemsService,
    orderingService,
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
    ['an item the site blocked', { blocked: ['inv-pi-1'] }, 'Purchasing blocked at this site'],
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
      { id: 'po-1', poNumber: 'PO-202611-0001', supplierId: 'sup-1', currencyCode: 'INR', isNew: true },
    ]);

    const result = await service.release({ id: 'pur-1', itemIds: ['pi-1', 'pi-2'] }, site);

    expect(itemsService.release).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'pur-1' }),
      ['pi-1', 'pi-2'],
      'user-1',
    );
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [standard],
      expect.objectContaining({ siteId: 'site-1', leCurrencyCode: 'INR' }),
    );
    expect(result.message).toContain('PO-202611-0001 (new)');
    expect(result.message).toContain('1 item wait to be received directly');
  });

  it('requires a rate for each currency whose new draft is not in the legal entity currency', async () => {
    const plans: DraftOrderPlan[] = [
      { supplierId: 'sup-1', currencyCode: 'USD', draft: null, needsRate: true, allocationIds: ['alloc-1'] },
      {
        supplierId: 'sup-2',
        currencyCode: 'EUR',
        draft: { id: 'po-9', poNumber: 'PO-9' },
        needsRate: false,
        allocationIds: ['alloc-2'],
      },
    ];
    const { service, orderingService, itemsService } = setup({ plans });

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Exchange Rate Required' }),
    });
    expect(orderingService.assertRatesGiven).toHaveBeenCalledWith(['USD'], new Map(), 'INR');
    expect(itemsService.release).not.toHaveBeenCalled();
  });

  it('accepts the rate it was given for a new foreign draft', async () => {
    const plans: DraftOrderPlan[] = [
      { supplierId: 'sup-1', currencyCode: 'USD', draft: null, needsRate: true, allocationIds: ['alloc-1'] },
    ];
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

  it('refuses a purchase closed for receiving', async () => {
    const { service } = setup({ purchase: purchase({ receivingClosedAt: new Date() }) });

    await expect(service.release({ id: 'pur-1', itemIds: ['pi-1'] }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Release' }),
    });
  });
});

describe('PurchasesItemsReleaseService.releaseAcrossPurchases', () => {
  // Two purchases at two sites, each with one item allocated to the same supplier
  function twoPurchases(secondItem: PurchaseItemRow = item('pi-2')) {
    const context = setup();
    const purchases: Record<string, PurchaseRow> = {
      'pur-1': purchase(),
      'pur-2': purchase({ id: 'pur-2', purchaseNumber: 'PUR-202611-0002', siteId: 'site-2' }),
    };
    context.purchasesRepository.findDetailOrThrow.mockImplementation((id: string) => Promise.resolve(purchases[id]));
    context.purchaseItemsRepository.findManyOnPurchaseOrThrow.mockImplementation((purchaseId: string) =>
      Promise.resolve(purchaseId === 'pur-1' ? [item('pi-1')] : [secondItem]),
    );
    context.allocationsService.findForOrdering.mockImplementation(({ purchaseId }: { purchaseId: string }) =>
      Promise.resolve(purchaseId === 'pur-1' ? [allocation('alloc-1', 'pi-1')] : [allocation('alloc-2', 'pi-2')]),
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

  it("stamps each purchase's items and orders at each purchase's site", async () => {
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
  it('shows the drafts joined or made, the rates needed, the items that wait and the blockers', async () => {
    const plans: DraftOrderPlan[] = [
      {
        supplierId: 'sup-1',
        currencyCode: 'INR',
        draft: { id: 'po-1', poNumber: 'PO-202611-0001' },
        needsRate: false,
        allocationIds: ['alloc-1'],
      },
      { supplierId: 'sup-3', currencyCode: 'USD', draft: null, needsRate: true, allocationIds: ['alloc-3'] },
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
    expect(preview.ratesNeeded).toEqual(['USD']);
    expect(preview.waitingItemIds).toEqual(['pi-2']);
    expect(preview.blockers).toEqual([{ itemId: 'pi-3', problems: ['Not fully allocated'] }]);
  });
});
