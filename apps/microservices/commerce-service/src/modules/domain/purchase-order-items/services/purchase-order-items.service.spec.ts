import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { AddPurchaseOrderItemDto } from '../dto/request/add-purchase-order-item.dto';
import type {
  PurchaseOrderItemRow,
  PurchaseOrderItemsDomainRepository,
} from '../repositories/purchase-order-items.repository';
import {
  type OrderedPurchaseOrderLine,
  PurchaseOrderItemsDomainService,
  type PurchaseOrderLinesContext,
} from './purchase-order-items.service';
import type { PurchaseOrderScheduleLinesDomainService } from './purchase-order-schedule-lines.service';

function setup(lines: Record<string, number | string>[] = []) {
  const addToCounters = jest.fn();
  const cancelOpen = jest.fn();
  const repository = {
    addToCounters,
    findByPurchaseOrderId: jest.fn().mockResolvedValue(lines),
  } as unknown as PurchaseOrderItemsDomainRepository;
  const scheduleLines = { cancelOpen } as unknown as PurchaseOrderScheduleLinesDomainService;
  return { service: new PurchaseOrderItemsDomainService(repository, scheduleLines), addToCounters, cancelOpen };
}

beforeAll(() => Logger.overrideLogger(false));

describe('PurchaseOrderItemsDomainService counters', () => {
  it('moves received by the accepted quantity and rejected by the rejected one when a receipt posts', async () => {
    const { service, addToCounters } = setup();
    await service.applyReceipt(
      [{ purchaseOrderItemId: 'poi-1', acceptedPrimaryQty: 95.5, rejectedPrimaryQty: 4.5 }],
      'apply',
    );
    expect(addToCounters).toHaveBeenCalledWith('poi-1', { receivedPrimaryQty: 95.5, rejectedPrimaryQty: 4.5 });
  });

  it('moves the receipt counters back on reversal', async () => {
    const { service, addToCounters } = setup();
    await service.applyReceipt(
      [{ purchaseOrderItemId: 'poi-1', acceptedPrimaryQty: 10, rejectedPrimaryQty: 0 }],
      'reverse',
    );
    expect(addToCounters).toHaveBeenCalledWith('poi-1', { receivedPrimaryQty: -10, rejectedPrimaryQty: -0 });
  });

  it('moves invoiced by invoiced + free on post and back on cancel', async () => {
    const { service, addToCounters } = setup();
    await service.applyInvoicing([{ purchaseOrderItemId: 'poi-1', invoicedPrimaryQty: 110 }], 'apply');
    await service.applyInvoicing([{ purchaseOrderItemId: 'poi-1', invoicedPrimaryQty: 110 }], 'reverse');
    expect(addToCounters).toHaveBeenNthCalledWith(1, 'poi-1', { invoicedPrimaryQty: 110 });
    expect(addToCounters).toHaveBeenNthCalledWith(2, 'poi-1', { invoicedPrimaryQty: -110 });
  });

  it('cancels what each line still had to receive when the order closes short', async () => {
    const { service, addToCounters, cancelOpen } = setup([
      { id: 'short', primaryUomQty: 100, freePrimaryQty: 10, cancelledPrimaryQty: 0, receivedPrimaryQty: 60.25 },
      { id: 'full', primaryUomQty: 50, freePrimaryQty: 0, cancelledPrimaryQty: 0, receivedPrimaryQty: 50 },
      { id: 'over', primaryUomQty: 20, freePrimaryQty: 0, cancelledPrimaryQty: 0, receivedPrimaryQty: 25 },
    ]);
    await expect(service.cancelRemaining('po-1')).resolves.toBe(1);
    expect(addToCounters).toHaveBeenCalledTimes(1);
    expect(addToCounters).toHaveBeenCalledWith('short', { cancelledPrimaryQty: 49.75 });
    expect(cancelOpen).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'short' }),
      expect.objectContaining({ id: 'full' }),
      expect.objectContaining({ id: 'over' }),
    ]);
  });
});

const po = (overrides: Partial<PurchaseOrderLinesContext> = {}): PurchaseOrderLinesContext => ({
  id: 'po-1',
  poNumber: 'PO-1',
  status: 'DRAFT',
  hasPostedGoodsReceipt: false,
  currencyCode: 'INR',
  conversionRates: {},
  orderDate: '2026-11-01',
  taxDate: '2026-11-01',
  ordering: 'ORDER_REQUIRED',
  supplyingSiteId: null,
  ...overrides,
});

const newLine = {
  inventoryItemId: 'item-1',
  uomId: 'uom-1',
  mrpId: null,
  expectedDeliveryDate: '2026-11-05',
  primaryUomQty: 10,
  scheme: { buyQty: null, freeQty: null, hasScheme: false },
  supplierCurrencies: ['INR', 'USD'],
  priceSource: 'MANUAL' as const,
};

const addDto: AddPurchaseOrderItemDto & { contentPrice: null } = {
  purchaseOrderId: 'po-1',
  inventoryItemId: 'item-1',
  uomId: 'uom-1',
  uomQty: 1,
  unitPrice: { currency: 'INR', value: '10.00' },
  contentPrice: null,
};

const item = (overrides: Partial<PurchaseOrderItemRow> = {}): PurchaseOrderItemRow =>
  ({
    id: 'poi-1',
    inventoryItemId: 'item-1',
    uomId: 'uom-1',
    mrpId: null,
    uomQty: 1,
    isTaxDateLocked: false,
    contentUomId: null,
    contentUnitPrice: null,
    contentUomQty: null,
    contentPrimaryUomQty: null,
    ...overrides,
  }) as PurchaseOrderItemRow;

const rejection = (label: string, field?: string) => ({
  response: expect.objectContaining(field ? { label, errors: [expect.objectContaining({ field })] } : { label }),
});

function serviceWith(
  repository: Record<string, jest.Mock | Record<string, jest.Mock>>,
  scheduleLines: Record<string, jest.Mock> = {},
) {
  return new PurchaseOrderItemsDomainService(
    repository as unknown as PurchaseOrderItemsDomainRepository,
    scheduleLines as unknown as PurchaseOrderScheduleLinesDomainService,
  );
}

describe('PurchaseOrderItemsDomainService validations', () => {
  it('locks lines once the order is past confirmation or a receipt is posted', async () => {
    const service = serviceWith({});
    await expect(service.addItem(po({ status: 'DELIVERY_COMPLETED' }), addDto, newLine)).rejects.toMatchObject(
      rejection('Cannot Edit Line Items'),
    );
    await expect(service.removeItem(po({ hasPostedGoodsReceipt: true }), 'poi-1')).rejects.toMatchObject(
      rejection('Cannot Edit Line Items'),
    );
  });

  it('refuses a line expected before the order date', async () => {
    const service = serviceWith({});
    await expect(
      service.addItem(po(), addDto, { ...newLine, expectedDeliveryDate: '2026-10-31' }),
    ).rejects.toMatchObject(rejection('Delivery Before Order Date', 'expectedDeliveryDate'));
  });

  it('refuses an item already ordered in the same unit at the same price and scheme', async () => {
    const service = serviceWith({ isOrderedOnSameTerms: jest.fn().mockResolvedValue(true) });
    await expect(service.addItem(po(), addDto, newLine)).rejects.toMatchObject(
      rejection('Already Ordered', 'inventoryItemId'),
    );
  });

  it('refuses a price in a currency the supplier does not trade in, or without a rate for it', async () => {
    const service = serviceWith({ isOrderedOnSameTerms: jest.fn().mockResolvedValue(false) });
    const inEur: AddPurchaseOrderItemDto & { contentPrice: null } = {
      ...addDto,
      unitPrice: { currency: 'EUR', value: '1.00' },
    };
    await expect(service.addItem(po(), inEur, newLine)).rejects.toMatchObject(
      rejection('Currency Not Accepted', 'unitPrice'),
    );
    const inUsd: AddPurchaseOrderItemDto & { contentPrice: null } = {
      ...addDto,
      unitPrice: { currency: 'USD', value: '1.00' },
    };
    await expect(service.addItem(po(), inUsd, newLine)).rejects.toMatchObject(
      rejection('Conversion Rate Required', 'conversionRate'),
    );
  });

  it('reports a line that is not on the order', async () => {
    const service = serviceWith({ findOnPurchaseOrder: jest.fn().mockResolvedValue(undefined) });
    await expect(service.findOnPurchaseOrderOrThrow('po-1', 'poi-9')).rejects.toMatchObject({ status: 404 });
  });

  it('refuses setting a tax date and following the order at once, or on a locked line', async () => {
    const service = serviceWith({
      findDetailOnPurchaseOrder: jest.fn().mockResolvedValue(item({ isTaxDateLocked: true })),
    });
    const both = {
      purchaseOrderId: 'po-1',
      itemId: 'poi-1',
      contentPrice: null,
      taxDate: '2026-11-02',
      followPoTaxDate: true,
    };
    await expect(service.updateItem(po(), both, newLine)).rejects.toMatchObject(
      rejection('Conflicting Tax Date', 'taxDate'),
    );
    const locked = { purchaseOrderId: 'po-1', itemId: 'poi-1', contentPrice: null, taxDate: '2026-11-02' };
    await expect(service.updateItem(po(), locked, newLine)).rejects.toMatchObject(
      rejection('Tax Date Locked', 'taxDate'),
    );
  });

  it('refuses changing the item of a line a goods receipt counts', async () => {
    const service = serviceWith({
      findDetailOnPurchaseOrder: jest.fn().mockResolvedValue(item()),
      isOnGoodsReceipt: jest.fn().mockResolvedValue(true),
    });
    const dto = { purchaseOrderId: 'po-1', itemId: 'poi-1', contentPrice: null, inventoryItemId: 'item-2' };
    await expect(service.updateItem(po(), dto, newLine)).rejects.toMatchObject(rejection('Cannot Change Item'));
  });

  it('refuses moving the order tax date while a following line is locked', async () => {
    const service = serviceWith({ hasLockedFollower: jest.fn().mockResolvedValue(true) });
    await expect(service.followPoTaxDate('po-1', '2026-11-02')).rejects.toMatchObject(
      rejection('Cannot Change Tax Date', 'taxDate'),
    );
  });
});

describe('PurchaseOrderItemsDomainService confirmation and invoicing', () => {
  const line = item({
    uomQty: 1,
    primaryUomQty: 10,
    unitPrice: 1000n,
    contentUomId: null,
    contentUnitPrice: null,
    contentUomQty: null,
    contentPrimaryUomQty: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
    expectedDeliveryDate: '2026-11-05',
    confirmation: 'NONE',
    invoicing: 'SUPPLIER_INVOICE',
  });
  const change = { purchaseOrderId: 'po-1', itemId: 'poi-1', contentPrice: null };
  const setupLine = (repository: Record<string, jest.Mock> = {}) => {
    const update = jest.fn();
    const service = serviceWith(
      {
        findDetailOnPurchaseOrder: jest.fn().mockResolvedValue(line),
        isOnGoodsReceipt: jest.fn().mockResolvedValue(false),
        update,
        ...repository,
      },
      { findByLineIds: jest.fn().mockResolvedValue([]) },
    );
    return { service, update };
  };

  it('starts a new line from the supplier, with nothing to confirm when its goods arrive with no order', async () => {
    const findSupplierControls = jest
      .fn()
      .mockResolvedValue({ confirmation: 'INBOUND_DELIVERY', invoicing: 'INVOICE_WITH_GOODS' });
    const service = serviceWith({ findSupplierControls });
    await expect(service.findDefaultControls(po())).resolves.toEqual({
      confirmation: 'INBOUND_DELIVERY',
      invoicing: 'INVOICE_WITH_GOODS',
    });
    await expect(service.findDefaultControls(po({ ordering: 'RECEIPT_WITHOUT_ORDER_ALLOWED' }))).resolves.toEqual({
      confirmation: 'NONE',
      invoicing: 'INVOICE_WITH_GOODS',
    });
  });

  it('refuses a new line once the supplier is no longer enrolled', async () => {
    const service = serviceWith({ findSupplierControls: jest.fn().mockResolvedValue(undefined) });
    await expect(service.findDefaultControls(po())).rejects.toMatchObject(rejection('Supplier Not Enrolled'));
  });

  it('changes one line and keeps what is left out', async () => {
    const { service, update } = setupLine();
    await service.updateItem(po(), { ...change, invoicing: 'SELF_INVOICING' }, newLine);
    expect(update).toHaveBeenCalledWith(
      'poi-1',
      expect.objectContaining({ confirmation: 'NONE', invoicing: 'SELF_INVOICING' }),
    );
  });

  it('refuses them on an order to one of our own sites, and a confirmation of goods with no order', async () => {
    const { service } = setupLine();
    await expect(
      service.updateItem(po({ supplyingSiteId: 'site-2' }), { ...change, invoicing: 'SELF_INVOICING' }, newLine),
    ).rejects.toMatchObject(rejection('One of Our Own Sites', 'invoicing'));
    await expect(
      service.updateItem(
        po({ ordering: 'RECEIPT_WITHOUT_ORDER_ALLOWED' }),
        { ...change, confirmation: 'ORDER_CONFIRMATION' },
        newLine,
      ),
    ).rejects.toMatchObject(rejection('Nothing to Confirm', 'confirmation'));
  });

  it('refuses changing the invoicing of a line a goods receipt counts', async () => {
    const { service } = setupLine({ isOnGoodsReceipt: jest.fn().mockResolvedValue(true) });
    await expect(
      service.updateItem(po(), { ...change, invoicing: 'INVOICE_WITH_GOODS' }, newLine),
    ).rejects.toMatchObject(rejection('Cannot Change Invoicing'));
  });
});

describe('PurchaseOrderItemsDomainService schedule lines', () => {
  const existingLine = {
    id: 'poi-1',
    inventoryItemId: 'item-1',
    uomId: 'uom-1',
    mrpId: null,
    unitPrice: 1000n,
    contentUomId: null,
    contentUnitPrice: null,
    contentUomQty: null,
    contentPrimaryUomQty: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
    hasScheme: false,
    uomQty: 10,
    primaryUomQty: 100,
    cancelledPrimaryQty: 0,
  };

  const ordered = (overrides: Partial<OrderedPurchaseOrderLine> = {}): OrderedPurchaseOrderLine => ({
    inventoryItemId: 'item-1',
    uomId: 'uom-1',
    mrpId: null,
    unitPrice: 1000n,
    contentPrice: null,
    priceSource: 'PRICE_LIST',
    scheme: { buyQty: null, freeQty: null, hasScheme: false },
    scheduleLines: [{ allocationId: 'alloc-2', deliveryDate: '2026-11-03', uomQty: 5, primaryUomQty: 50 }],
    ...overrides,
  });

  function mergeSetup() {
    const update = jest.fn().mockImplementation((id: string, data: object) => ({ ...existingLine, id, ...data }));
    const create = jest.fn().mockImplementation((data: object) => ({ id: 'poi-new', ...data }));
    const repository = {
      query: { findMany: jest.fn().mockResolvedValue([existingLine]) },
      findById: jest.fn().mockResolvedValue(existingLine),
      findSupplierItemCopy: jest
        .fn()
        .mockResolvedValue({ supplierItemCode: 'SUP-1', supplierItemName: 'Supplier Name' }),
      findSupplierControls: jest
        .fn()
        .mockResolvedValue({ confirmation: 'ORDER_CONFIRMATION', invoicing: 'SELF_INVOICING' }),
      findItemTolerances: jest.fn().mockResolvedValue([]),
      create,
      update,
    };
    const addForAllocations = jest.fn();
    const scheduleLines = {
      addForAllocations,
      findByLineIds: jest.fn().mockResolvedValue([
        { deliveryDate: '2026-11-03', uomQty: 5, primaryUomQty: 50, cancelledPrimaryQty: 0 },
        { deliveryDate: '2026-11-08', uomQty: 10, primaryUomQty: 100, cancelledPrimaryQty: 0 },
      ]),
    };
    return { service: serviceWith(repository, scheduleLines), create, update, addForAllocations };
  }

  it('merges a line on the same item, unit, price and scheme into the existing line, resynced from its schedule lines', async () => {
    const { service, create, update, addForAllocations } = mergeSetup();
    const lines = await service.addOrMergeLines(po(), [ordered()]);
    expect(create).not.toHaveBeenCalled();
    expect(addForAllocations).toHaveBeenCalledWith('poi-1', [
      { allocationId: 'alloc-2', deliveryDate: '2026-11-03', uomQty: 5, primaryUomQty: 50 },
    ]);
    expect(update).toHaveBeenCalledWith(
      'poi-1',
      expect.objectContaining({
        expectedDeliveryDate: '2026-11-03',
        uomQty: 15,
        primaryUomQty: 150,
        totalPrice: 15000n,
        primaryUomUnitPrice: 100n,
        freePrimaryQty: 0,
        cancelledPrimaryQty: 0,
      }),
    );
    expect(lines).toHaveLength(1);
  });

  it('adds a new line when the price or scheme differs, at the sum of its schedule lines and their earliest date', async () => {
    const { service, create, addForAllocations } = mergeSetup();
    await service.addOrMergeLines(po(), [
      ordered({
        unitPrice: 900n,
        scheduleLines: [
          { allocationId: 'alloc-2', deliveryDate: '2026-11-09', uomQty: 2, primaryUomQty: 20 },
          { allocationId: 'alloc-3', deliveryDate: '2026-11-04', uomQty: 3, primaryUomQty: 30 },
        ],
      }),
      ordered({ scheme: { buyQty: 10, freeQty: 1, hasScheme: true } }),
    ]);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        expectedDeliveryDate: '2026-11-04',
        uomQty: 5,
        primaryUomQty: 50,
        totalPrice: 4500n,
        supplierItemCode: 'SUP-1',
        supplierItemName: 'Supplier Name',
        confirmation: 'ORDER_CONFIRMATION',
        invoicing: 'SELF_INVOICING',
      }),
    );
    expect(addForAllocations).toHaveBeenCalledTimes(2);
  });

  it('refuses to change the MRP of a line a goods receipt counts', async () => {
    const service = serviceWith(
      {
        findDetailOnPurchaseOrder: jest.fn().mockResolvedValue(item()),
        isOnGoodsReceipt: jest.fn().mockResolvedValue(true),
      },
      {},
    );
    await expect(
      service.updateItem(po(), { itemId: 'poi-1', contentPrice: null } as never, { ...newLine, mrpId: 'mrp-40' }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Cannot Change MRP' }) });
  });

  it('adds a new line for the same item at another MRP', async () => {
    const { service, create } = mergeSetup();
    await service.addOrMergeLines(po(), [ordered({ mrpId: 'mrp-40' })]);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ mrpId: 'mrp-40' }));
  });

  it('merges two new lines on the same terms within one call', async () => {
    const { service, create, addForAllocations } = mergeSetup();
    await service.addOrMergeLines(po(), [ordered({ uomId: 'uom-2' }), ordered({ uomId: 'uom-2' })]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(addForAllocations).toHaveBeenNthCalledWith(2, 'poi-new', expect.any(Array));
  });

  it('refuses a quantity change on a line that orders allocations, and a date change over several schedule lines', async () => {
    const line = item({
      uomQty: 10,
      primaryUomQty: 100,
      unitPrice: 1000n,
      schemeBuyQty: null,
      schemeFreeQty: null,
      expectedDeliveryDate: '2026-11-05',
    });
    const service = serviceWith(
      { findDetailOnPurchaseOrder: jest.fn().mockResolvedValue(line), update: jest.fn() },
      {
        findByLineIds: jest.fn().mockResolvedValue([
          { id: 'sl-1', purchaseItemAllocationId: 'alloc-1' },
          { id: 'sl-2', purchaseItemAllocationId: null },
        ]),
      },
    );
    const changed = { mrpId: null, primaryUomQty: 200, scheme: newLine.scheme, supplierCurrencies: ['INR'] };
    await expect(
      service.updateItem(po(), { purchaseOrderId: 'po-1', itemId: 'poi-1', contentPrice: null, uomQty: 20 }, changed),
    ).rejects.toMatchObject(rejection('Quantity From Purchases', 'uomQty'));
    const sameQty = { ...changed, primaryUomQty: 100 };
    await expect(
      service.updateItem(
        po(),
        { purchaseOrderId: 'po-1', itemId: 'poi-1', contentPrice: null, expectedDeliveryDate: '2026-11-06' },
        sameQty,
      ),
    ).rejects.toMatchObject(rejection('Several Delivery Dates', 'expectedDeliveryDate'));
  });

  it('keeps the own schedule line of a manual line equal to the line', async () => {
    const line = item({
      uomQty: 10,
      primaryUomQty: 100,
      unitPrice: 1000n,
      schemeBuyQty: null,
      schemeFreeQty: null,
      expectedDeliveryDate: '2026-11-05',
    });
    const updateToMatchLine = jest.fn();
    const service = serviceWith(
      { findDetailOnPurchaseOrder: jest.fn().mockResolvedValue(line), update: jest.fn() },
      {
        findByLineIds: jest.fn().mockResolvedValue([{ id: 'sl-1', purchaseItemAllocationId: null }]),
        updateToMatchLine,
      },
    );
    await service.updateItem(
      po(),
      { purchaseOrderId: 'po-1', itemId: 'poi-1', contentPrice: null, uomQty: 20, expectedDeliveryDate: '2026-11-07' },
      { mrpId: null, primaryUomQty: 200, scheme: newLine.scheme, supplierCurrencies: ['INR'] },
    );
    expect(updateToMatchLine).toHaveBeenCalledWith('sl-1', {
      deliveryDate: '2026-11-07',
      uomQty: 20,
      primaryUomQty: 200,
    });
  });
});

describe('PurchaseOrderItemsDomainService delivery and invoice controls', () => {
  const ordered = (overrides: Partial<PurchaseOrderItemRow> = {}) =>
    item({
      primaryUomQty: 1350,
      freePrimaryQty: 0,
      cancelledPrimaryQty: 0,
      receivedPrimaryQty: 1300,
      returnedPrimaryQty: 0,
      underDeliveryTolerancePct: 0,
      deliveryCompleted: false,
      ...overrides,
    });
  const received = (deliveryCompletion: 'AUTOMATIC' | 'COMPLETED' | 'MORE_EXPECTED') => [
    { purchaseOrderItemId: 'poi-1', deliveryCompletion },
  ];
  const completionOf = (line: PurchaseOrderItemRow) => {
    const update = jest.fn();
    return { service: serviceWith({ findRowsByIds: jest.fn().mockResolvedValue([line]), update }), update };
  };

  it('keeps a short line open unless the receipt says it is complete or the shortfall is accepted', async () => {
    const open = completionOf(ordered());
    await open.service.completeDeliveries(received('AUTOMATIC'));
    expect(open.update).not.toHaveBeenCalled();

    const chosen = completionOf(ordered());
    await chosen.service.completeDeliveries(received('COMPLETED'));
    expect(chosen.update).toHaveBeenCalledWith('poi-1', { deliveryCompleted: true });

    const tolerated = completionOf(ordered({ underDeliveryTolerancePct: 5 }));
    await tolerated.service.completeDeliveries(received('AUTOMATIC'));
    expect(tolerated.update).toHaveBeenCalledWith('poi-1', { deliveryCompleted: true });
  });

  it('keeps a completed line completed when late goods come, and opens it again when more is expected', async () => {
    const late = completionOf(ordered({ deliveryCompleted: true, receivedPrimaryQty: 1320 }));
    await late.service.completeDeliveries(received('AUTOMATIC'));
    expect(late.update).not.toHaveBeenCalled();

    const reopened = completionOf(ordered({ deliveryCompleted: true, receivedPrimaryQty: 1320 }));
    await reopened.service.completeDeliveries(received('MORE_EXPECTED'));
    expect(reopened.update).toHaveBeenCalledWith('poi-1', { deliveryCompleted: false });
  });

  it("takes the delivery limits of the supplier's item over the supplier's own, each from the closest level", async () => {
    const service = serviceWith({
      findSupplierControls: jest.fn().mockResolvedValue({
        confirmation: 'NONE',
        invoicing: 'SUPPLIER_INVOICE',
        invoiceMatching: 'GOODS_RECEIPT',
        underDeliveryTolerancePct: 1,
        overDeliveryTolerancePct: 2,
        unlimitedOverDelivery: false,
      }),
      findItemTolerances: jest.fn().mockResolvedValue([
        { underDeliveryTolerancePct: null, overDeliveryTolerancePct: 5, unlimitedOverDelivery: false },
        { underDeliveryTolerancePct: 3, overDeliveryTolerancePct: null, unlimitedOverDelivery: true },
      ]),
    });
    await expect(
      service.findDefaultControls(po(), { inventoryItemId: 'item-1', uomId: 'uom-1' }),
    ).resolves.toMatchObject({
      underDeliveryTolerancePct: 3,
      overDeliveryTolerancePct: 5,
      unlimitedOverDelivery: false,
    });
  });

  it('completes a delivery only on a sent order to an outside supplier', async () => {
    const update = jest.fn();
    const service = serviceWith({ findOnPurchaseOrder: jest.fn().mockResolvedValue(ordered()), update });
    const change = { id: 'po-1', itemId: 'poi-1', deliveryCompleted: true };
    await expect(service.setControls(po(), change)).rejects.toMatchObject(rejection('Order Not Sent'));
    await expect(
      service.setControls(po({ status: 'CONFIRMED', supplyingSiteId: 'site-2' }), change),
    ).rejects.toMatchObject(rejection('One of Our Own Sites'));
    await service.setControls(po({ status: 'CONFIRMED' }), change);
    expect(update).toHaveBeenCalledWith('poi-1', { deliveryCompleted: true });
  });
});
