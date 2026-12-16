import 'reflect-metadata';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import type { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type {
  PurchaseItemRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import type { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import {
  type DraftOrderPlan,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { StockTransferOrderingService } from '@/modules/site/purchase-ordering/services/stock-transfer-ordering.service';
import type { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchasesItemsReleaseService } from '../../items/release/services/purchases-items-release.service';
import { PurchasesItemListService } from './purchases-item-list.service';

beforeAll(() => Logger.overrideLogger(false));

const site = {
  sites: [
    { siteId: 'site-1', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata' },
    { siteId: 'site-3', legalEntityId: 'le-b', currencyCode: 'OMR', timezone: 'Asia/Muscat' },
  ],
  userId: 'user-1',
};

const allocation = (id: string, overrides: Partial<OrderingAllocationRow> = {}): OrderingAllocationRow =>
  ({
    id,
    purchaseItemId: `pi-${id}`,
    purchaseId: 'pur-1',
    purchaseNumber: 'PUR-202611-0001',
    purchaseStatus: 'OPEN',
    receivingClosedAt: null,
    purchasingOrganizationId: 'po-org-1',
    siteId: 'site-1',
    purchasingGroupId: 'pg-ph',
    supplierId: 'sup-1',
    supplierName: 'Acme',
    purchaseType: 'STANDARD',
    releasedAt: new Date(),
    currencyCode: 'INR',
    unitPrice: 100n,
    primaryUomQty: 10,
    scheduledPrimaryQty: 0,
    purchasingBlockedReason: null,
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

interface SetupOptions {
  allocations?: OrderingAllocationRow[];
  snapshot?: ReturnType<typeof snapshot> | undefined;
  plans?: DraftOrderPlan[];
  items?: PurchaseItemRow[];
}

function setup(options: SetupOptions = {}) {
  const database = { runInTransaction: jest.fn((fn: () => unknown) => fn()) };
  const allocationsService = {
    findForOrdering: jest.fn().mockResolvedValue(options.allocations ?? [allocation('alloc-1')]),
  };
  const purchaseItemsRepository = { findByIdsOrThrow: jest.fn().mockResolvedValue(options.items ?? []) };
  const supplierTermsService = {
    findPurchasingSnapshot: jest.fn().mockResolvedValue('snapshot' in options ? options.snapshot : snapshot()),
    purchasableProblemOf: SupplierTermsDomainService.prototype.purchasableProblemOf,
  };
  const orderingService = {
    ordersFirst: PurchaseOrderingService.prototype.ordersFirst,
    openToOrder: (row: OrderingAllocationRow) =>
      Decimal.max(0, new Decimal(row.primaryUomQty).minus(row.scheduledPrimaryQty)),
    assertRatesGiven: jest.fn(PurchaseOrderingService.prototype.assertRatesGiven),
    ratesInto: PurchaseOrderingService.prototype.ratesInto,
    planDrafts: jest.fn().mockResolvedValue(options.plans ?? []),
    addAllocations: jest.fn().mockResolvedValue([
      {
        id: 'po-1',
        poNumber: 'PO-202611-0001',
        siteId: 'site-1',
        supplierId: 'sup-1',
        purchasingGroupId: 'pg-ph',
        currencyCode: 'INR',
        isNew: false,
      },
    ]),
  };
  const transferOrderingService = {
    transfersStock: StockTransferOrderingService.prototype.transfersStock,
    addAllocations: jest.fn().mockResolvedValue([]),
  };
  const progressService = { notifyPurchases: jest.fn() };
  const releaseService = {
    releaseAcrossPurchases: jest.fn().mockResolvedValue({ success: true, message: 'ok' }),
    isCallerGroup: PurchasesItemsReleaseService.prototype.isCallerGroup,
  };
  const service = new PurchasesItemListService(
    database as unknown as PrimaryDatabaseService,
    {} as PurchaseItemsDomainService,
    purchaseItemsRepository as unknown as PurchaseItemsDomainRepository,
    { requireSiteOf: PurchasesDomainRepository.prototype.requireSiteOf } as unknown as PurchasesDomainRepository,
    allocationsService as unknown as PurchaseItemAllocationsDomainService,
    supplierTermsService as unknown as SupplierTermsDomainService,
    {} as UomConversionsDomainService,
    orderingService as unknown as PurchaseOrderingService,
    transferOrderingService as unknown as StockTransferOrderingService,
    progressService as unknown as PurchaseProgressService,
    releaseService as unknown as PurchasesItemsReleaseService,
  );
  return { service, database, orderingService, transferOrderingService, progressService, releaseService };
}

const refused = (field: string, message: string) => ({
  response: expect.objectContaining({
    label: 'Allocations Need Attention',
    errors: [expect.objectContaining({ field, message: expect.stringContaining(message) })],
  }),
});

describe('PurchasesItemListService.order', () => {
  it.each([
    [
      'an allocation whose item is not released',
      { allocations: [allocation('alloc-1', { releasedAt: null })] },
      'Not released',
    ],
    [
      'an allocation of a direct type',
      { allocations: [allocation('alloc-1', { purchaseType: 'DIRECT_RECEIPT' })] },
      'Acme is received directly, not ordered',
    ],
    [
      'an allocation with nothing left to order',
      { allocations: [allocation('alloc-1', { scheduledPrimaryQty: 10 })] },
      'Nothing left to order',
    ],
    [
      'an allocation on a purchase closed for receiving',
      { allocations: [allocation('alloc-1', { receivingClosedAt: new Date() })] },
      '"PUR-202611-0001" no longer orders',
    ],
    [
      'an allocation of a supplier blocked from purchasing',
      { snapshot: snapshot({ purchasingBlocked: true }) },
      'Acme: Supplier blocked from purchasing',
    ],
    [
      'an allocation whose item the site blocked',
      { allocations: [allocation('alloc-1', { purchasingBlockedReason: 'Recalled' })] },
      'Purchasing blocked at its site',
    ],
  ])('refuses %s naming the allocation', async (_name, options, message) => {
    const { service, orderingService } = setup(options as SetupOptions);

    await expect(service.order({ allocationIds: ['alloc-1'] }, site)).rejects.toMatchObject(
      refused('allocationIds.alloc-1', message),
    );
    expect(orderingService.addAllocations).not.toHaveBeenCalled();
  });

  it('refuses the whole order when one of several allocations cannot go', async () => {
    const ok = allocation('alloc-1');
    const notReleased = allocation('alloc-2', { releasedAt: null });
    const { service, orderingService } = setup({ allocations: [ok, notReleased] });

    await expect(service.order({ allocationIds: ['alloc-1', 'alloc-2'] }, site)).rejects.toMatchObject(
      refused('allocationIds.alloc-2', 'Not released'),
    );
    expect(orderingService.addAllocations).not.toHaveBeenCalled();
  });

  it('rejects an allocation it cannot find', async () => {
    const { service } = setup({ allocations: [] });

    await expect(service.order({ allocationIds: ['alloc-1'] }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ detail: 'Allocation not found.' }),
    });
  });

  it('requires a rate for a new draft in a foreign currency before writing anything', async () => {
    const plans: DraftOrderPlan[] = [
      {
        siteId: 'site-1',
        supplierId: 'sup-1',
        purchasingGroupId: 'pg-ph',
        currencyCode: 'USD',
        fixedOrderDate: null,
        legalEntityId: 'le-a',
        leCurrencyCode: 'INR',
        draft: null,
        needsRate: true,
        allocationIds: ['alloc-1'],
      },
    ];
    const { service, database } = setup({ allocations: [allocation('alloc-1', { currencyCode: 'USD' })], plans });

    await expect(service.order({ allocationIds: ['alloc-1'] }, site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Exchange Rate Required' }),
    });
    expect(database.runInTransaction).not.toHaveBeenCalled();
  });

  it('puts the allocations on their drafts once, in one transaction, and tells their purchases', async () => {
    const first = allocation('alloc-1');
    const second = allocation('alloc-2', { purchaseId: 'pur-2', purchaseNumber: 'PUR-202611-0002' });
    const { service, database, orderingService, progressService } = setup({ allocations: [first, second] });

    const result = await service.order(
      { allocationIds: ['alloc-1', 'alloc-2'], exchangeRates: [{ currencyCode: 'USD', rate: 83.25 }] },
      site,
    );

    expect(database.runInTransaction).toHaveBeenCalledTimes(1);
    expect(orderingService.addAllocations).toHaveBeenCalledTimes(1);
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [first, second],
      expect.objectContaining({ siteId: 'site-1', exchangeRates: new Map([['USD', 83.25]]) }),
    );
    expect(progressService.notifyPurchases).toHaveBeenCalledWith(['pur-1', 'pur-2']);
    expect(result.message).toBe('2 allocations put on draft purchase order PO-202611-0001.');
  });

  it('puts an allocation to one of our own sites on its draft stock transfer, not a PO', async () => {
    const transfer = allocation('alloc-1', {
      supplierId: 'sup-wh',
      supplierName: 'Kompally Warehouse',
      purchaseType: 'STOCK_TRANSFER',
      supplyingSiteId: 'site-9',
    });
    const { service, orderingService, transferOrderingService } = setup({
      allocations: [transfer],
      snapshot: snapshot({ purchaseType: 'STOCK_TRANSFER', hasLegalEntityRecord: false }),
    });
    orderingService.addAllocations.mockResolvedValue([]);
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

    const result = await service.order({ allocationIds: ['alloc-1'] }, site);

    expect(orderingService.addAllocations).toHaveBeenCalledWith([], expect.objectContaining({ siteId: 'site-1' }));
    expect(transferOrderingService.addAllocations).toHaveBeenCalledWith(
      [transfer],
      expect.objectContaining({ siteId: 'site-1', legalEntityId: 'le-a' }),
    );
    expect(result.message).toBe('1 allocation put on draft stock transfer ST-202612-0001 (new).');
  });

  it("orders each site's allocations in that site's legal entity", async () => {
    const first = allocation('alloc-1');
    const second = allocation('alloc-2', { siteId: 'site-3', currencyCode: 'OMR' });
    const { service, orderingService } = setup({ allocations: [first, second] });

    await service.order({ allocationIds: ['alloc-1', 'alloc-2'] }, site);

    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [first],
      expect.objectContaining({ siteId: 'site-1', legalEntityId: 'le-a', leCurrencyCode: 'INR' }),
    );
    expect(orderingService.addAllocations).toHaveBeenCalledWith(
      [second],
      expect.objectContaining({ siteId: 'site-3', legalEntityId: 'le-b', leCurrencyCode: 'OMR' }),
    );
  });
});

describe('PurchasesItemListService.release', () => {
  it('groups the picked items by purchase and releases them as one, passing the rates on', async () => {
    const items = [
      { id: 'pi-1', purchaseId: 'pur-2' },
      { id: 'pi-2', purchaseId: 'pur-1' },
      { id: 'pi-3', purchaseId: 'pur-2' },
    ] as PurchaseItemRow[];
    const { service, releaseService } = setup({ items });
    const exchangeRates = [{ currencyCode: 'USD', rate: 83.25 }];

    await service.release({ purchaseItemIds: ['pi-1', 'pi-2', 'pi-3'], exchangeRates }, site);

    expect(releaseService.releaseAcrossPurchases).toHaveBeenCalledTimes(1);
    expect(releaseService.releaseAcrossPurchases).toHaveBeenCalledWith(
      [
        { id: 'pur-1', itemIds: ['pi-2'] },
        { id: 'pur-2', itemIds: ['pi-1', 'pi-3'] },
      ],
      exchangeRates,
      site,
    );
  });
});
