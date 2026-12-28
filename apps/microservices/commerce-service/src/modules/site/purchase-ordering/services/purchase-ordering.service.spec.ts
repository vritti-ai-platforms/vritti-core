import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import 'reflect-metadata';
import type { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import type { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import {
  type OrderingAllocationRow,
  PurchaseItemAllocationsDomainRepository,
} from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { OrderedScheduleLine } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import { PurchaseOrdersDomainRepository } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { type PurchaseOrderStatus, PurchaseOrderStatusValues } from '@/db/schema';
import type { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchaseOrderingService } from './purchase-ordering.service';

beforeAll(() => Logger.overrideLogger(false));

const allocation = (overrides: Partial<OrderingAllocationRow> = {}): OrderingAllocationRow =>
  ({
    id: 'alloc-1',
    purchasingOrganizationId: 'po-org-1',
    siteId: 'site-1',
    purchasingGroupId: 'pg-ph',
    supplierId: 'sup-a',
    currencyCode: 'INR',
    inventoryItemId: 'item-1',
    inventoryItemName: 'Paracetamol',
    uomId: 'uom-strip',
    uomQty: 10,
    primaryUomQty: 100,
    scheduledPrimaryQty: 0,
    unitPrice: 500n,
    schemeBuyQty: null,
    schemeFreeQty: null,
    hasScheme: false,
    neededBy: null,
    orderDate: null,
    supplyingSiteId: null,
    ...overrides,
  }) as OrderingAllocationRow;

const scheduleLine = (overrides: Partial<OrderedScheduleLine> = {}): OrderedScheduleLine =>
  ({
    id: 'sl-1',
    purchaseOrderId: 'po-1',
    purchaseOrderItemId: 'line-1',
    purchaseItemAllocationId: 'alloc-1',
    poNumber: 'PO-1',
    poStatus: PurchaseOrderStatusValues.SENT,
    deliveryDate: '2026-11-25',
    uomQty: 10,
    primaryUomQty: 100,
    cancelledPrimaryQty: 0,
    ...overrides,
  }) as OrderedScheduleLine;

const site = { siteId: 'site-1', legalEntityId: 'le-a', leCurrencyCode: 'INR', siteTaxContexts: [] };

function setup() {
  const database = { runInTransaction: jest.fn((fn: () => Promise<unknown>) => fn()) };
  const purchaseOrdersService = {
    createForPurchase: jest.fn(
      (order: {
        siteId: string;
        supplierId: string;
        purchasingGroupId: string;
        currencyCode: string;
        orderDate: string;
      }) => Promise.resolve({ id: `po-new-${order.siteId}`, poNumber: 'PO-NEW', ...order }),
    ),
    refreshSnapshot: jest.fn(),
    syncTotalAmount: jest.fn(),
    findDetailOrThrow: jest.fn(),
    delete: jest.fn(),
    changeStatus: jest.fn(),
    completeDelivery: jest.fn(),
    syncProgress: jest.fn(),
    resolveExchangeRateOrThrow: PurchaseOrdersDomainService.prototype.resolveExchangeRateOrThrow,
  };
  const purchaseOrdersRepository = {
    lockOpenDraft: jest.fn(),
    findOpenDraft: jest.fn().mockResolvedValue(undefined),
    findOpenDraftForUpdate: jest.fn().mockResolvedValue(undefined),
    isOpenDraftConflict: PurchaseOrdersDomainRepository.prototype.isOpenDraftConflict,
  };
  const purchaseOrderItemsService = {
    addOrMergeLines: jest.fn().mockResolvedValue([]),
    removeUnscheduledLines: jest.fn(),
    findRowsByPurchaseOrderIds: jest.fn().mockResolvedValue([]),
    syncFromScheduleLines: jest.fn(),
    cancelRemaining: jest.fn(),
  };
  const scheduleLinesService = {
    removeFromDraft: jest.fn(),
    cancelOpen: jest.fn().mockResolvedValue(0),
    findByLineIds: jest.fn().mockResolvedValue([]),
  };
  const supplierTermsService = {
    findBySupplierAndSiteOrThrow: jest.fn().mockResolvedValue({
      paymentTermId: 'term-1',
      purchaseWay: {
        confirmation: 'NONE',
        invoicing: 'SUPPLIER_INVOICE',
        ordering: 'ORDER_REQUIRED',
        fromOwnSite: false,
      },
      approvalEnabled: false,
      approvalThreshold: null,
      approvalCurrencyCode: 'INR',
      qualityCheckEnabled: false,
    }),
  };
  const supplierItemsService = { findTermsAtSite: jest.fn().mockResolvedValue(new Map()) };
  const mrpsService = { findCurrentIds: jest.fn().mockResolvedValue(new Map([['item-1|uom-strip', 'mrp-50']])) };
  const internalSupplyService = {
    followPurchaseOrder: jest.fn(),
    priceDraft: jest.fn(),
    sitesOf: jest.fn((supply: unknown) => supply),
  };
  const service = new PurchaseOrderingService(
    database as unknown as PrimaryDatabaseService,
    purchaseOrdersService as unknown as PurchaseOrdersDomainService,
    purchaseOrdersRepository as unknown as PurchaseOrdersDomainRepository,
    purchaseOrderItemsService as unknown as PurchaseOrderItemsDomainService,
    scheduleLinesService as unknown as PurchaseOrderScheduleLinesDomainService,
    { openToOrder: PurchaseItemAllocationsDomainService.prototype.openToOrder } as PurchaseItemAllocationsDomainService,
    {
      requireUnitPrice: PurchaseItemAllocationsDomainRepository.prototype.requireUnitPrice,
    } as PurchaseItemAllocationsDomainRepository,
    supplierTermsService as unknown as SupplierTermsDomainService,
    supplierItemsService as unknown as SupplierItemsDomainService,
    { recordSentOrder: jest.fn() } as unknown as PurchasingRulesService,
    {} as InboundDeliveriesDomainService,
    {} as InboundDeliveryLinesDomainService,
    {} as GoodsReceiptsDomainService,
    mrpsService as unknown as InventoryItemMrpsDomainService,
    internalSupplyService as unknown as InternalSupplyService,
    {
      findContentPrices: jest.fn((lines) => Promise.resolve(lines.map(() => null))),
    } as unknown as UomConversionsDomainService,
  );
  return {
    service,
    database,
    purchaseOrdersService,
    purchaseOrdersRepository,
    purchaseOrderItemsService,
    scheduleLinesService,
    supplierItemsService,
    supplierTermsService,
    mrpsService,
    internalSupplyService,
  };
}

describe('PurchaseOrderingService.addAllocations, to one of our own sites', () => {
  const fromMedchal = allocation({
    supplyingSiteId: 'site-medchal',
    unitPrice: null,
    purchaseWay: {
      confirmation: 'NONE',
      invoicing: 'SUPPLIER_INVOICE',
      ordering: 'ORDER_REQUIRED',
      fromOwnSite: true,
    },
  });

  it('prices the draft by the selling catalog as it is made', async () => {
    const { service, purchaseOrdersService, internalSupplyService } = setup();
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue({ id: 'po-new-site-1' });
    await service.addAllocations([fromMedchal], site);
    expect(internalSupplyService.priceDraft).toHaveBeenCalledWith(
      { id: 'po-new-site-1' },
      { receivingSiteId: 'site-1', supplyingSiteId: 'site-medchal' },
    );
  });

  it('joins the line an item already has on the draft, whatever the catalog priced it at', async () => {
    const { service, purchaseOrdersRepository, purchaseOrderItemsService } = setup();
    purchaseOrdersRepository.findOpenDraftForUpdate.mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-1',
      siteId: 'site-1',
      currencyCode: 'INR',
      orderDate: '2026-11-20',
    });
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([
      { inventoryItemId: 'item-1', uomId: 'uom-strip', unitPrice: 2750n },
    ]);
    await service.addAllocations([fromMedchal], site);
    expect(purchaseOrderItemsService.addOrMergeLines).toHaveBeenCalledWith(expect.anything(), [
      expect.objectContaining({ unitPrice: 2750n }),
    ]);
  });

  it('asks no catalog for an outside supplier', async () => {
    const { service, internalSupplyService } = setup();
    await service.addAllocations([allocation()], site);
    expect(internalSupplyService.priceDraft).not.toHaveBeenCalled();
  });
});

describe('PurchaseOrderingService.addAllocations', () => {
  it('joins the open draft of the supplier and currency, copying its enrollment again', async () => {
    const { service, purchaseOrdersService, purchaseOrdersRepository } = setup();
    purchaseOrdersRepository.findOpenDraftForUpdate.mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-1',
      siteId: 'site-1',
      supplierId: 'sup-a',
      purchasingGroupId: 'pg-ph',
      currencyCode: 'INR',
      orderDate: '2026-11-20',
    });

    const [joined] = await service.addAllocations([allocation()], site);

    expect(purchaseOrdersService.createForPurchase).not.toHaveBeenCalled();
    expect(purchaseOrdersService.refreshSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'po-1' }),
      expect.objectContaining({ paymentTermId: 'term-1' }),
    );
    expect(purchaseOrdersService.syncTotalAmount).toHaveBeenCalledWith('po-1');
    expect(joined).toEqual({
      id: 'po-1',
      poNumber: 'PO-1',
      siteId: 'site-1',
      supplierId: 'sup-a',
      purchasingGroupId: 'pg-ph',
      currencyCode: 'INR',
      isNew: false,
    });
  });

  it("creates a draft dated today at the site, in its legal entity, purchasing org and the item's group, on the terms' payment term", async () => {
    const { service, purchaseOrdersService, supplierTermsService } = setup();

    const [created] = await service.addAllocations([allocation()], site);

    expect(supplierTermsService.findBySupplierAndSiteOrThrow).toHaveBeenCalledWith('sup-a', 'site-1', {
      purchasingOrganizationId: 'po-org-1',
      legalEntityId: 'le-a',
    });
    expect(purchaseOrdersService.createForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        siteId: 'site-1',
        legalEntityId: 'le-a',
        purchasingOrganizationId: 'po-org-1',
        purchasingGroupId: 'pg-ph',
        supplierId: 'sup-a',
        currencyCode: 'INR',
        exchangeRate: { fromUnits: 1, toUnits: 1 },
        paymentTermId: 'term-1',
        status: PurchaseOrderStatusValues.DRAFT,
        orderDate: service.todayAt(),
      }),
    );
    expect(purchaseOrdersService.refreshSnapshot).not.toHaveBeenCalled();
    expect(created.isNew).toBe(true);
  });

  it('locks the drafts in supplier and currency order and skips allocations with nothing left to order', async () => {
    const { service, purchaseOrdersRepository } = setup();

    const joined = await service.addAllocations(
      [
        allocation({ id: 'alloc-b', supplierId: 'sup-b' }),
        allocation({ id: 'alloc-a', supplierId: 'sup-a' }),
        allocation({ id: 'alloc-done', supplierId: 'sup-c', scheduledPrimaryQty: 100 }),
      ],
      site,
    );

    expect(purchaseOrdersRepository.lockOpenDraft.mock.calls.map(([key]) => key.supplierId)).toEqual([
      'sup-a',
      'sup-b',
    ]);
    expect(joined.map((ref) => ref.supplierId)).toEqual(['sup-a', 'sup-b']);
  });

  it("splits one supplier's allocations by their items' purchasing groups into one draft each", async () => {
    const { service, purchaseOrdersService, purchaseOrdersRepository } = setup();

    const joined = await service.addAllocations(
      [
        allocation({ id: 'alloc-ph', purchasingGroupId: 'pg-ph' }),
        allocation({ id: 'alloc-fm', purchasingGroupId: 'pg-fm', inventoryItemId: 'item-2' }),
        allocation({ id: 'alloc-gen', purchasingGroupId: 'pg-gen', inventoryItemId: 'item-3' }),
      ],
      site,
    );

    expect(purchaseOrdersRepository.lockOpenDraft.mock.calls.map(([key]) => key.purchasingGroupId)).toEqual([
      'pg-fm',
      'pg-gen',
      'pg-ph',
    ]);
    expect(purchaseOrdersService.createForPurchase.mock.calls.map(([order]) => order.purchasingGroupId)).toEqual([
      'pg-fm',
      'pg-gen',
      'pg-ph',
    ]);
    expect(joined).toHaveLength(3);
  });

  it('keeps allocations of one supplier, group and currency on one draft', async () => {
    const { service, purchaseOrdersService } = setup();

    await service.addAllocations(
      [allocation({ id: 'alloc-1' }), allocation({ id: 'alloc-2', inventoryItemId: 'item-2' })],
      site,
    );

    expect(purchaseOrdersService.createForPurchase).toHaveBeenCalledTimes(1);
  });

  it('puts allocations with their own order date on a draft of their own, dated and fixed to that day', async () => {
    const { service, purchaseOrdersService, purchaseOrdersRepository } = setup();

    const joined = await service.addAllocations(
      [
        allocation({ id: 'alloc-undated' }),
        allocation({ id: 'alloc-dec-1', inventoryItemId: 'item-2', orderDate: '2026-12-01' }),
        allocation({ id: 'alloc-dec-1b', inventoryItemId: 'item-3', orderDate: '2026-12-01' }),
        allocation({ id: 'alloc-dec-3', inventoryItemId: 'item-4', orderDate: '2026-12-03' }),
      ],
      site,
    );

    expect(purchaseOrdersRepository.lockOpenDraft.mock.calls.map(([key]) => key.fixedOrderDate)).toEqual([
      null,
      '2026-12-01',
      '2026-12-03',
    ]);
    expect(purchaseOrdersRepository.findOpenDraftForUpdate.mock.calls.map(([key]) => key.fixedOrderDate)).toEqual([
      null,
      '2026-12-01',
      '2026-12-03',
    ]);
    expect(
      purchaseOrdersService.createForPurchase.mock.calls.map(([order]) => [
        order.orderDate,
        (order as unknown as { orderDateFixed: boolean }).orderDateFixed,
      ]),
    ).toEqual([
      [service.todayAt(), false],
      ['2026-12-01', true],
      ['2026-12-03', true],
    ]);
    expect(joined).toHaveLength(3);
  });

  it('plans one draft per order date in the preview', async () => {
    const { service } = setup();

    const plans = await service.planDrafts(
      [allocation({ id: 'alloc-undated' }), allocation({ id: 'alloc-dated', orderDate: '2026-12-01' })],
      site,
    );

    expect(plans.map((plan) => [plan.fixedOrderDate, plan.allocationIds])).toEqual([
      [null, ['alloc-undated']],
      ['2026-12-01', ['alloc-dated']],
    ]);
  });

  it('schedules what is still open of each allocation in its unit, due when needed or after the lead time', async () => {
    const { service, purchaseOrderItemsService, supplierItemsService, purchaseOrdersRepository } = setup();
    purchaseOrdersRepository.findOpenDraftForUpdate.mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-1',
      supplierId: 'sup-a',
      currencyCode: 'INR',
      orderDate: '2026-11-20',
    });
    const late = allocation({ id: 'alloc-late', scheduledPrimaryQty: 40, neededBy: '2026-12-01' });
    const leadTimed = allocation({ id: 'alloc-lead', inventoryItemId: 'item-2', neededBy: null });
    supplierItemsService.findTermsAtSite.mockResolvedValue(
      new Map([
        [
          SupplierItemsDomainService.termsKey(leadTimed),
          { leadTimeDays: 3, minOrderQuantity: null, orderMultiple: null },
        ],
      ]),
    );

    await service.addAllocations([late, leadTimed], site);

    const [, lines] = purchaseOrderItemsService.addOrMergeLines.mock.calls[0];
    expect(lines.map((line: { scheduleLines: unknown[] }) => line.scheduleLines[0])).toEqual([
      { allocationId: 'alloc-late', deliveryDate: '2026-12-01', uomQty: 6, primaryUomQty: 60 },
      { allocationId: 'alloc-lead', deliveryDate: '2026-11-23', uomQty: 10, primaryUomQty: 100 },
    ]);
    expect(lines[0].unitPrice).toBe(500n);
  });

  it('never schedules before the order date when the item was needed earlier', async () => {
    const { service, purchaseOrderItemsService, purchaseOrdersRepository } = setup();
    purchaseOrdersRepository.findOpenDraftForUpdate.mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-1',
      supplierId: 'sup-a',
      currencyCode: 'INR',
      orderDate: '2026-11-20',
    });

    await service.addAllocations([allocation({ neededBy: '2026-11-01' })], site);

    const [, [line]] = purchaseOrderItemsService.addOrMergeLines.mock.calls[0];
    expect(line.scheduleLines[0].deliveryDate).toBe('2026-11-20');
  });

  it("orders each released item at its current MRP in the order's currency", async () => {
    const { service, purchaseOrderItemsService, purchaseOrdersRepository, mrpsService } = setup();
    purchaseOrdersRepository.findOpenDraftForUpdate.mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-1',
      supplierId: 'sup-a',
      currencyCode: 'INR',
      orderDate: '2026-11-20',
    });

    await service.addAllocations([allocation()], site);

    const [, [line]] = purchaseOrderItemsService.addOrMergeLines.mock.calls[0];
    expect(line.mrpId).toBe('mrp-50');
    expect(mrpsService.findCurrentIds).toHaveBeenCalledWith(
      [expect.objectContaining({ inventoryItemId: 'item-1' })],
      'INR',
    );
  });

  it('refuses a new draft in a foreign currency without its rate', async () => {
    const { service } = setup();

    await expect(service.addAllocations([allocation({ currencyCode: 'USD' })], site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Exchange Rate Required', detail: expect.stringContaining('USD') }),
    });
  });

  it('creates a new draft in a foreign currency at the given rate', async () => {
    const { service, purchaseOrdersService } = setup();

    await service.addAllocations([allocation({ currencyCode: 'USD' })], {
      ...site,
      exchangeRates: new Map([['USD', { fromUnits: 4, toUnits: 333 }]]),
    });

    expect(purchaseOrdersService.createForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ currencyCode: 'USD', exchangeRate: { fromUnits: 4, toUnits: 333 } }),
    );
  });

  it('retries once when a racing request made the draft first', async () => {
    const { service, database } = setup();
    const conflict = new Error('duplicate key', {
      cause: { code: '23505', constraint: 'uq_purchase_orders_open_draft' },
    });
    database.runInTransaction.mockRejectedValueOnce(conflict);

    const joined = await service.addAllocations([allocation()], site);

    expect(database.runInTransaction).toHaveBeenCalledTimes(2);
    expect(joined).toHaveLength(1);
  });

  it('rethrows any other failure without retrying', async () => {
    const { service, database } = setup();
    database.runInTransaction.mockRejectedValueOnce(new Error('connection lost'));

    await expect(service.addAllocations([allocation()], site)).rejects.toThrow('connection lost');
    expect(database.runInTransaction).toHaveBeenCalledTimes(1);
  });
});

describe('PurchaseOrderingService.assertRatesGiven', () => {
  it('names every foreign currency without a rate', () => {
    const { service } = setup();

    const refuse = () =>
      service.assertRatesGiven(['USD', 'EUR', 'INR', 'USD'], new Map([['EUR', { fromUnits: 1, toUnits: 90 }]]), 'INR');

    expect(refuse).toThrow(BadRequestException);
    expect(refuse).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          detail: 'Enter how much 1 USD is in INR to order in USD.',
          errors: [{ field: 'exchangeRates', message: 'Rate for USD' }],
        }),
      }),
    );
  });

  it('passes when every foreign currency has a rate', () => {
    const { service } = setup();

    expect(() =>
      service.assertRatesGiven(['USD', 'INR'], new Map([['USD', { fromUnits: 1, toUnits: 83 }]]), 'INR'),
    ).not.toThrow();
  });
});

describe('PurchaseOrderingService.removeScheduleLines', () => {
  it('deletes a draft left without lines and names it', async () => {
    const { service, purchaseOrdersService, purchaseOrderItemsService, scheduleLinesService } = setup();
    const po = { id: 'po-1', poNumber: 'PO-1', status: PurchaseOrderStatusValues.DRAFT };
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue(po);
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([]);

    const change = await service.removeScheduleLines([scheduleLine({ poStatus: PurchaseOrderStatusValues.DRAFT })]);

    expect(scheduleLinesService.removeFromDraft).toHaveBeenCalledWith(po, ['sl-1']);
    expect(purchaseOrderItemsService.removeUnscheduledLines).toHaveBeenCalledWith(po, ['line-1']);
    expect(purchaseOrdersService.delete).toHaveBeenCalledWith(expect.objectContaining({ id: 'po-1' }));
    expect(purchaseOrdersService.syncTotalAmount).not.toHaveBeenCalled();
    expect(change).toEqual({ purchaseOrderItemIds: ['line-1'], deletedOrderNumbers: ['PO-1'] });
  });

  it('resyncs the lines left and the total of a draft still holding lines', async () => {
    const { service, purchaseOrdersService, purchaseOrderItemsService } = setup();
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-1',
      status: PurchaseOrderStatusValues.DRAFT,
    });
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([{ id: 'line-1' }, { id: 'line-2' }]);

    const change = await service.removeScheduleLines([scheduleLine({ poStatus: PurchaseOrderStatusValues.DRAFT })]);

    expect(purchaseOrderItemsService.syncFromScheduleLines).toHaveBeenCalledWith('line-1');
    expect(purchaseOrderItemsService.syncFromScheduleLines).not.toHaveBeenCalledWith('line-2');
    expect(purchaseOrdersService.syncTotalAmount).toHaveBeenCalledWith('po-1');
    expect(purchaseOrdersService.delete).not.toHaveBeenCalled();
    expect(change.deletedOrderNumbers).toEqual([]);
  });
});

describe('PurchaseOrderingService.cancelOpen', () => {
  const poOf = (status: PurchaseOrderStatus) => ({ id: 'po-1', poNumber: 'PO-1', status });

  it.each([PurchaseOrderStatusValues.DRAFT, PurchaseOrderStatusValues.CANCELLED])('refuses a %s PO', async (status) => {
    const { service, purchaseOrdersService } = setup();
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue(poOf(status));

    await expect(service.cancelOpen([scheduleLine()])).rejects.toThrow(ConflictException);
  });

  it('cancels only the named schedule lines and cancels a sent PO left with nothing open or received', async () => {
    const { service, purchaseOrdersService, purchaseOrderItemsService, scheduleLinesService } = setup();
    const po = poOf(PurchaseOrderStatusValues.SENT);
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue(po);
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([
      { id: 'line-1', receivedPrimaryQty: 0 },
      { id: 'line-9', receivedPrimaryQty: 0 },
    ]);
    scheduleLinesService.cancelOpen.mockResolvedValue(100);
    scheduleLinesService.findByLineIds.mockResolvedValue([
      { purchaseOrderItemId: 'line-1', primaryUomQty: 100, cancelledPrimaryQty: 100 },
    ]);

    const change = await service.cancelOpen([scheduleLine()]);

    expect(scheduleLinesService.cancelOpen).toHaveBeenCalledWith(
      [{ id: 'line-1', receivedPrimaryQty: 0 }],
      new Set(['sl-1']),
    );
    expect(purchaseOrderItemsService.syncFromScheduleLines).toHaveBeenCalledWith('line-1');
    expect(purchaseOrdersService.changeStatus).toHaveBeenCalledWith(po, PurchaseOrderStatusValues.CANCELLED);
    expect(change.purchaseOrderItemIds).toEqual(['line-1']);
  });

  it('marks a confirmed PO partly received delivery completed once nothing is left open', async () => {
    const { service, purchaseOrdersService, purchaseOrderItemsService, scheduleLinesService } = setup();
    const po = poOf(PurchaseOrderStatusValues.CONFIRMED);
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue(po);
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([{ id: 'line-1', receivedPrimaryQty: 40 }]);
    scheduleLinesService.cancelOpen.mockResolvedValue(60);
    scheduleLinesService.findByLineIds.mockResolvedValue([
      { purchaseOrderItemId: 'line-1', primaryUomQty: 100, cancelledPrimaryQty: 60 },
    ]);

    await service.cancelOpen([scheduleLine({ poStatus: PurchaseOrderStatusValues.CONFIRMED })]);

    expect(purchaseOrdersService.changeStatus).not.toHaveBeenCalled();
    expect(purchaseOrdersService.completeDelivery).toHaveBeenCalledWith(po);
    expect(purchaseOrderItemsService.cancelRemaining).toHaveBeenCalledWith('po-1');
    expect(purchaseOrdersService.syncProgress).toHaveBeenCalledWith(['po-1']);
  });

  it('leaves a PO alone while other schedule lines are still open on it', async () => {
    const { service, purchaseOrdersService, purchaseOrderItemsService, scheduleLinesService } = setup();
    purchaseOrdersService.findDetailOrThrow.mockResolvedValue(poOf(PurchaseOrderStatusValues.SENT));
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([{ id: 'line-1', receivedPrimaryQty: 0 }]);
    scheduleLinesService.cancelOpen.mockResolvedValue(100);
    scheduleLinesService.findByLineIds.mockResolvedValue([
      { purchaseOrderItemId: 'line-1', primaryUomQty: 100, cancelledPrimaryQty: 100 },
      { purchaseOrderItemId: 'line-1', primaryUomQty: 50, cancelledPrimaryQty: 0 },
    ]);

    await service.cancelOpen([scheduleLine()]);

    expect(purchaseOrdersService.changeStatus).not.toHaveBeenCalled();
    expect(purchaseOrdersService.completeDelivery).not.toHaveBeenCalled();
  });
});

describe('PurchaseOrderingService.backToDraftMerging', () => {
  const po = {
    id: 'po-1',
    siteId: 'site-1',
    supplierId: 'sup-a',
    purchasingGroupId: 'pg-ph',
    currencyCode: 'INR',
    orderDate: '2026-11-20',
    orderDateFixed: false,
  };

  it('deletes a sibling draft before the PO becomes a draft, then takes over its schedule lines', async () => {
    const {
      service,
      purchaseOrdersService,
      purchaseOrdersRepository,
      purchaseOrderItemsService,
      scheduleLinesService,
    } = setup();
    const order: string[] = [];
    purchaseOrdersRepository.findOpenDraftForUpdate.mockResolvedValue({ id: 'po-2', poNumber: 'PO-2' });
    purchaseOrdersService.findDetailOrThrow.mockImplementation((id: string) =>
      Promise.resolve({ id, poNumber: id === 'po-2' ? 'PO-2' : 'PO-1', orderDate: '2026-11-20' }),
    );
    purchaseOrdersService.delete.mockImplementation(() => {
      order.push('delete');
      return Promise.resolve();
    });
    purchaseOrderItemsService.findRowsByPurchaseOrderIds.mockResolvedValue([
      {
        id: 'line-2',
        inventoryItemId: 'item-1',
        uomId: 'uom-strip',
        unitPrice: 500n,
        schemeBuyQty: null,
        schemeFreeQty: null,
        hasScheme: false,
      },
    ]);
    scheduleLinesService.findByLineIds.mockResolvedValue([
      {
        purchaseOrderItemId: 'line-2',
        purchaseItemAllocationId: 'alloc-2',
        deliveryDate: '2026-11-18',
        uomQty: 5,
        primaryUomQty: 50,
      },
    ]);

    const merged = await service.backToDraftMerging(po, () => {
      order.push('toDraft');
      return Promise.resolve('back');
    });

    expect(order).toEqual(['delete', 'toDraft']);
    expect(purchaseOrderItemsService.addOrMergeLines).toHaveBeenCalledWith(expect.objectContaining({ id: 'po-1' }), [
      expect.objectContaining({
        inventoryItemId: 'item-1',
        unitPrice: 500n,
        scheduleLines: [{ allocationId: 'alloc-2', deliveryDate: '2026-11-20', uomQty: 5, primaryUomQty: 50 }],
      }),
    ]);
    expect(purchaseOrdersService.syncTotalAmount).toHaveBeenCalledWith('po-1');
    expect(merged).toEqual({ result: 'back', mergedNumber: 'PO-2' });
  });

  it('only moves the PO back to draft when the supplier has no other draft', async () => {
    const { service, purchaseOrdersService, purchaseOrderItemsService } = setup();
    const toDraft = jest.fn().mockResolvedValue('back');

    const merged = await service.backToDraftMerging(po, toDraft);

    expect(toDraft).toHaveBeenCalledTimes(1);
    expect(purchaseOrdersService.delete).not.toHaveBeenCalled();
    expect(purchaseOrderItemsService.addOrMergeLines).not.toHaveBeenCalled();
    expect(merged).toEqual({ result: 'back', mergedNumber: null });
  });
});
