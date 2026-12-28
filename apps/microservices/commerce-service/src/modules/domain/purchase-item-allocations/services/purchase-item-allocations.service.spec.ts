import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import type { PurchaseItemAllocation } from '@/db/schema';
import { PurchaseItemAllocationsDomainRepository } from '../repositories/purchase-item-allocations.repository';
import {
  type AllocationContext,
  type AllocationNeed,
  PurchaseItemAllocationsDomainService,
} from './purchase-item-allocations.service';

beforeAll(() => Logger.overrideLogger(false));

const context = (overrides: Partial<AllocationContext> = {}): AllocationContext => ({
  purchase: {
    id: 'pur-1',
    purchaseNumber: 'PUR-202611-0001',
    status: 'OPEN',
    approvalStatus: 'APPROVED',
    quotationsRequired: false,
    receivingClosedAt: null,
  },
  item: { id: 'pi-1' },
  supplierId: 'sup-1',
  allowsUnpriced: false,
  supplierCurrencies: ['INR', 'USD'],
  ...overrides,
});

const allocation = (overrides: Partial<PurchaseItemAllocation> = {}): PurchaseItemAllocation =>
  ({
    id: 'alloc-1',
    purchaseItemId: 'pi-1',
    supplierId: 'sup-1',
    supplierQuotationItemId: 'sqi-1',
    uomId: 'uom-strip',
    uomQty: 10,
    primaryUomQty: 100,
    currencyCode: 'INR',
    unitPrice: 5_000n,
    contentUomId: null,
    contentUnitPrice: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
    hasScheme: false,
    freePrimaryQty: 0,
    releasedAt: null,
    releasedBy: null,
    ...overrides,
  }) as PurchaseItemAllocation;

const need = (overrides: Partial<AllocationNeed> = {}): AllocationNeed => ({
  inventoryItemName: 'Paracetamol',
  primaryQty: 1000,
  primaryUomSymbol: 'tab',
  unitPrimaryQty: 10,
  orderMultiple: null,
  uomSymbol: 'strip',
  uomDecimals: 0,
  ...overrides,
});

const placed = { defaultCurrencyCode: 'INR', orderDate: null, listPrice: null };

const entered = {
  id: 'pur-1',
  purchaseItemId: 'pi-1',
  supplierId: 'sup-1',
  uomId: 'uom-strip',
  primaryQty: 180,
  unitPrice: { currency: 'INR' as const, value: '12.50' },
  contentPrice: null,
};

function setup(existing?: PurchaseItemAllocation, otherPrimaryQty = '0') {
  const repository = {
    sumCoveredQtyForItem: jest.fn().mockResolvedValue(otherPrimaryQty),
    create: jest.fn().mockImplementation((row) => Promise.resolve({ id: 'alloc-new', ...row })),
    update: jest.fn(),
    delete: jest.fn(),
    findForItemAndSupplier: jest.fn().mockResolvedValue(existing),
  };
  const service = new PurchaseItemAllocationsDomainService(
    repository as unknown as PurchaseItemAllocationsDomainRepository,
  );
  return { service, repository };
}

describe('PurchaseItemAllocationsDomainService.quotedQuantity', () => {
  const { service } = setup();
  const noScheme = { schemeBuyQty: null, schemeFreeQty: null };

  it('rounds the requested primary quantity up to whole quotation units', () => {
    expect(service.quotedQuantity(95, 10, noScheme, null)).toEqual({ uomQty: 10, primaryUomQty: 100 });
    expect(service.quotedQuantity(100, 10, noScheme, null)).toEqual({ uomQty: 10, primaryUomQty: 100 });
    expect(service.quotedQuantity(1, 12, noScheme, null)).toEqual({ uomQty: 1, primaryUomQty: 12 });
  });

  it('keeps fractional unit sizes exact', () => {
    expect(service.quotedQuantity(0.7, 0.1, noScheme, null)).toEqual({ uomQty: 7, primaryUomQty: 0.7 });
    expect(service.quotedQuantity(1, 0.333, noScheme, null)).toEqual({ uomQty: 4, primaryUomQty: 1.332 });
  });

  it("pays only for what the scheme's free goods do not cover", () => {
    const tenPlusTwo = { schemeBuyQty: 10, schemeFreeQty: 2 };
    expect(service.quotedQuantity(12, 1, tenPlusTwo, null)).toEqual({ uomQty: 10, primaryUomQty: 10 });
    expect(service.quotedQuantity(11, 1, tenPlusTwo, null)).toEqual({ uomQty: 10, primaryUomQty: 10 });
    expect(service.quotedQuantity(25, 1, tenPlusTwo, null)).toEqual({ uomQty: 21, primaryUomQty: 21 });
    expect(service.quotedQuantity(5, 1, tenPlusTwo, null)).toEqual({ uomQty: 5, primaryUomQty: 5 });
  });

  it("rounds up to the supplier's next order multiple", () => {
    expect(service.quotedQuantity(41, 1, noScheme, 40)).toEqual({ uomQty: 80, primaryUomQty: 80 });
    expect(service.quotedQuantity(80, 1, noScheme, 40)).toEqual({ uomQty: 80, primaryUomQty: 80 });
    expect(service.quotedQuantity(95, 10, noScheme, 4)).toEqual({ uomQty: 12, primaryUomQty: 120 });
  });
});

describe('PurchaseItemAllocationsDomainService entered allocations', () => {
  it('is refused on a purchase that requires quotations', () => {
    const { assertEnteredAllowed } = PurchaseItemAllocationsDomainRepository.prototype;
    expect(() => assertEnteredAllowed(context().purchase)).not.toThrow();
    expect(() => assertEnteredAllowed({ ...context().purchase, quotationsRequired: true })).toThrow(
      BadRequestException,
    );
  });

  it('stores the price in minor units with the free quantity its scheme earns', async () => {
    const { service, repository } = setup();
    await service.create(
      context(),
      { ...entered, schemeBuyQty: 9, schemeFreeQty: 1 },
      { uomQty: 18, primaryUomQty: 180 },
      need(),
      placed,
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        supplierId: 'sup-1',
        currencyCode: 'INR',
        unitPrice: 1250n,
        hasScheme: true,
        freePrimaryQty: 20,
      }),
    );
  });

  it('leaves the price out only for a supplier its invoice prices', async () => {
    const unpriced = { ...entered, unitPrice: undefined };
    const quantity = { uomQty: 18, primaryUomQty: 180 };
    await expect(setup().service.create(context(), unpriced, quantity, need(), placed)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Unit Price Required' }),
    });
    const direct = context({ allowsUnpriced: true });
    const { service, repository } = setup();
    await service.create(direct, unpriced, quantity, need(), placed);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ unitPrice: null, currencyCode: 'INR' }));
  });

  it("refuses a price outside the supplier's currencies and a half scheme", async () => {
    const quantity = { uomQty: 18, primaryUomQty: 180 };
    const euro = { ...entered, unitPrice: { currency: 'EUR' as const, value: '1.00' } };
    await expect(setup().service.create(context(), euro, quantity, need(), placed)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      setup().service.create(context(), { ...entered, schemeBuyQty: 9 }, quantity, need(), placed),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Incomplete Scheme' }) });
  });

  it('refuses a second allocation of the item to the same supplier', async () => {
    const { service } = setup(allocation());
    await expect(
      service.create(context(), entered, { uomQty: 18, primaryUomQty: 180 }, need(), placed),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('PurchaseItemAllocationsDomainService locking', () => {
  it('locks an allocation once it is released', async () => {
    const { service, repository } = setup();
    const released = allocation({ releasedAt: new Date(), releasedBy: 'user-1' });
    await expect(service.remove(context(), released)).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.update(
        context(),
        released,
        { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null },
        { uomQty: 10, primaryUomQty: 100 },
        need(),
        null,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('refuses allocating a purchase that is not approved yet', async () => {
    const { service, repository } = setup();
    const draft = context({ purchase: { ...context().purchase, approvalStatus: 'SUBMITTED' } });
    await expect(
      service.create(draft, entered, { uomQty: 18, primaryUomQty: 180 }, need(), placed),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Not Approved' }) });
    expect(repository.create).not.toHaveBeenCalled();
    expect(service.isEditable(draft.purchase, allocation())).toBe(false);
  });

  it("keeps an unreleased allocation editable however far its item's other allocations are", async () => {
    const { service, repository } = setup();
    await service.remove(context(), allocation());
    expect(repository.delete).toHaveBeenCalledWith('alloc-1');
  });

  it('refuses allocation changes once the purchase is closed for receiving', async () => {
    const { service } = setup();
    const closed = context({ purchase: { ...context().purchase, receivingClosedAt: new Date() } });
    await expect(service.remove(closed, allocation())).rejects.toMatchObject({
      response: expect.objectContaining({ detail: expect.stringMatching(/closed for receiving/) }),
    });
  });

  it('reports editability from the purchase and the allocation release', () => {
    const { service } = setup();
    const { purchase } = context();
    expect(service.isEditable(purchase, { releasedAt: null })).toBe(true);
    expect(service.isEditable(purchase, { releasedAt: new Date() })).toBe(false);
    expect(service.isEditable({ ...purchase, status: 'COMPLETED' }, { releasedAt: null })).toBe(false);
  });

  it('refuses allocation changes once the purchase is no longer open', async () => {
    const { service } = setup();
    const cancelled = context({ purchase: { ...context().purchase, status: 'CANCELLED' } });
    await expect(service.remove(cancelled, allocation())).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('PurchaseItemAllocationsDomainService updates', () => {
  const quantity = { uomQty: 12, primaryUomQty: 120 };

  it('changes only the quantity on a purchase that requires quotations, keeping the quotation line', async () => {
    const { service, repository } = setup();
    const quoted = context({ purchase: { ...context().purchase, quotationsRequired: true } });
    await expect(
      service.update(
        quoted,
        allocation(),
        { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, unitPrice: null },
        quantity,
        need(),
        null,
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Quoted Terms' }) });
    await service.update(
      quoted,
      allocation(),
      { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, primaryQty: 120 },
      quantity,
      need(),
      null,
    );
    expect(repository.update).toHaveBeenCalledWith(
      'alloc-1',
      expect.objectContaining({ supplierQuotationItemId: 'sqi-1', uomQty: 12, unitPrice: 5_000n }),
    );
  });

  it('clears the price and the scheme with nulls, leaving the quotation line', async () => {
    const { service, repository } = setup();
    const direct = context({ allowsUnpriced: true });
    await service.update(
      direct,
      allocation({ schemeBuyQty: 9, schemeFreeQty: 1, hasScheme: true }),
      {
        id: 'pur-1',
        allocationId: 'alloc-1',
        contentPrice: null,
        unitPrice: null,
        schemeBuyQty: null,
        schemeFreeQty: null,
      },
      quantity,
      need(),
      null,
    );
    expect(repository.update).toHaveBeenCalledWith(
      'alloc-1',
      expect.objectContaining({
        supplierQuotationItemId: null,
        unitPrice: null,
        schemeBuyQty: null,
        schemeFreeQty: null,
        hasScheme: false,
        freePrimaryQty: 0,
      }),
    );
  });
});

describe('PurchaseItemAllocationsDomainService order dates', () => {
  const quantity = { uomQty: 18, primaryUomQty: 180 };
  const listPrice = {
    currencyCode: 'USD',
    unitPrice: 900n,
    contentUomId: null,
    contentUnitPrice: null,
    priceSource: 'PRICE_LIST' as const,
    schemeBuyQty: 9,
    schemeFreeQty: 1,
  };

  it('takes the list price on the order day when no price is entered, marking it system-priced', async () => {
    const { service, repository } = setup();
    await service.create(context(), { ...entered, unitPrice: undefined }, quantity, need(), {
      defaultCurrencyCode: 'INR',
      orderDate: '2026-12-01',
      listPrice,
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        currencyCode: 'USD',
        unitPrice: 900n,
        schemeBuyQty: 9,
        schemeFreeQty: 1,
        hasScheme: true,
        freePrimaryQty: 20,
        isManualPrice: false,
        orderDate: '2026-12-01',
      }),
    );
  });

  it('keeps an entered price over the list price, marking it priced by hand', async () => {
    const { service, repository } = setup();
    await service.create(context(), entered, quantity, need(), {
      defaultCurrencyCode: 'INR',
      orderDate: null,
      listPrice,
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ currencyCode: 'INR', unitPrice: 1250n, isManualPrice: true, orderDate: null }),
    );
  });

  it('re-prices on a new order date unless a price is entered, and clears the date with null', async () => {
    const { service, repository } = setup();
    const listed = allocation({ supplierQuotationItemId: null, isManualPrice: false, orderDate: '2026-12-01' });
    const repriced = {
      currencyCode: 'INR',
      unitPrice: 4_000n,
      contentUomId: null,
      contentUnitPrice: null,
      priceSource: 'LAST_ORDER' as const,
      schemeBuyQty: null,
      schemeFreeQty: null,
    };
    await service.update(
      context(),
      listed,
      { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, orderDate: '2026-12-05' },
      { uomQty: 10, primaryUomQty: 100 },
      need(),
      repriced,
    );
    expect(repository.update).toHaveBeenLastCalledWith(
      'alloc-1',
      expect.objectContaining({ orderDate: '2026-12-05', unitPrice: 4_000n, isManualPrice: false }),
    );
    await service.update(
      context(),
      listed,
      {
        id: 'pur-1',
        allocationId: 'alloc-1',
        contentPrice: null,
        orderDate: null,
        unitPrice: { currency: 'INR', value: '30.00' },
      },
      { uomQty: 10, primaryUomQty: 100 },
      need(),
      null,
    );
    expect(repository.update).toHaveBeenLastCalledWith(
      'alloc-1',
      expect.objectContaining({ orderDate: null, unitPrice: 3_000n, isManualPrice: true }),
    );
  });

  it('moves allocations to a new date, re-pricing only those given a new price', async () => {
    const { service, repository } = setup();
    await service.followOrderDate([
      { allocation: allocation({ id: 'alloc-manual' }), orderDate: '2026-12-05', repriced: null },
      {
        allocation: allocation({ id: 'alloc-listed', uomQty: 18, primaryUomQty: 180 }),
        orderDate: '2026-12-05',
        repriced: listPrice,
      },
    ]);
    expect(repository.update).toHaveBeenCalledWith('alloc-manual', { orderDate: '2026-12-05' });
    expect(repository.update).toHaveBeenCalledWith('alloc-listed', {
      orderDate: '2026-12-05',
      currencyCode: 'USD',
      unitPrice: 900n,
      contentUomId: null,
      contentUnitPrice: null,
      priceSource: 'PRICE_LIST',
      schemeBuyQty: 9,
      schemeFreeQty: 1,
      hasScheme: true,
      freePrimaryQty: 20,
    });
  });

  it('orders by the needed-by date less the lead time, and is late to order only past it while unreleased', () => {
    const { service } = setup();
    expect(service.orderByOf('2026-12-20', 2)).toBe('2026-12-18');
    expect(service.orderByOf('2026-12-20', null)).toBe('2026-12-20');
    expect(service.orderByOf(null, 2)).toBeNull();
    expect(service.isLateToOrder('2026-12-18', '2026-12-18', false)).toBe(false);
    expect(service.isLateToOrder('2026-12-18', '2026-12-19', false)).toBe(true);
    expect(service.isLateToOrder('2026-12-18', '2026-12-19', true)).toBe(false);
    expect(service.isLateToOrder(null, '2026-12-19', false)).toBe(false);
  });

  it('prices on the order date, else today; only list prices follow it', () => {
    const { service } = setup();
    expect(service.orderDayOf('2026-12-01', '2026-12-15')).toBe('2026-12-01');
    expect(service.orderDayOf(null, '2026-12-15')).toBe('2026-12-15');
    expect(service.isListPriced({ isManualPrice: false, supplierQuotationItemId: null })).toBe(true);
    expect(service.isListPriced({ isManualPrice: true, supplierQuotationItemId: null })).toBe(false);
    expect(service.isListPriced({ isManualPrice: false, supplierQuotationItemId: 'sqi-1' })).toBe(false);
  });
});

describe('PurchaseItemAllocationsDomainService need cap', () => {
  const create = (otherPrimaryQty: string, primaryUomQty: number, itemNeed = need({ primaryQty: 95 })) => {
    const { service, repository } = setup(undefined, otherPrimaryQty);
    const result = service.create(context(), entered, { uomQty: primaryUomQty / 10, primaryUomQty }, itemNeed, placed);
    return { result, repository };
  };

  it('allows an allocation within what the item still needs', async () => {
    const { result, repository } = create('30', 50);
    await expect(result).resolves.toBeDefined();
    expect(repository.sumCoveredQtyForItem).toHaveBeenCalledWith('pi-1', undefined);
  });

  it('allows an allocation that reaches the need exactly', async () => {
    await expect(create('45', 50).result).resolves.toBeDefined();
  });

  it('allows rounding up to a whole unit to reach the need', async () => {
    await expect(create('30', 70).result).resolves.toBeDefined();
    await expect(create('0', 100).result).resolves.toBeDefined();
  });

  it('refuses more than the rounding up to a whole unit', async () => {
    const { result, repository } = create('30', 80);
    await expect(result).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'More Than Needed',
        detail: '"Paracetamol" needs 95 tab and 30 tab is already allocated, so at most 7 strip can be allocated.',
        errors: [{ field: 'primaryQty', message: 'At most 7 strip' }],
      }),
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuses any allocation once the other allocations already cover the need', async () => {
    await expect(create('95', 10).result).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'More Than Needed',
        errors: [{ field: 'primaryQty', message: 'Already fully allocated' }],
      }),
    });
    await expect(create('100', 1, need({ primaryQty: 95, unitPrimaryQty: 1 })).result).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('leaves the allocation being updated out of what is already allocated', async () => {
    const { service, repository } = setup(undefined, '40');
    await service.update(
      context(),
      allocation({ primaryUomQty: 50, uomQty: 5 }),
      { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, primaryQty: 60 },
      { uomQty: 6, primaryUomQty: 60 },
      need({ primaryQty: 100 }),
      null,
    );
    expect(repository.sumCoveredQtyForItem).toHaveBeenCalledWith('pi-1', 'alloc-1');
    expect(repository.update).toHaveBeenCalledWith('alloc-1', expect.objectContaining({ primaryUomQty: 60 }));
    await expect(
      service.update(
        context(),
        allocation({ primaryUomQty: 50, uomQty: 5 }),
        { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, primaryQty: 70 },
        { uomQty: 7, primaryUomQty: 70 },
        need({ primaryQty: 100 }),
        null,
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'More Than Needed' }) });
  });

  it("counts the scheme's free goods toward the need, paying only for the rest", async () => {
    const tab = need({ primaryQty: 12, unitPrimaryQty: 1, uomSymbol: 'tab' });
    const scheme = { ...entered, uomId: 'uom-tab', schemeBuyQty: 10, schemeFreeQty: 2 };
    const allocate = (uomQty: number, itemNeed = tab) => {
      const { service } = setup();
      return service.create(
        context(),
        { ...scheme, primaryQty: uomQty },
        { uomQty, primaryUomQty: uomQty },
        itemNeed,
        placed,
      );
    };
    await expect(allocate(10)).resolves.toMatchObject({ primaryUomQty: 10, freePrimaryQty: 2 });
    await expect(allocate(11)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'More Than Needed',
        detail:
          '"Paracetamol" needs 12 tab and 0 tab is already allocated, so at most 10 tab with its free goods can be allocated.',
      }),
    });
    // Needing 11, 10 still pays for the free block that reaches it
    await expect(allocate(10, need({ primaryQty: 11, unitPrimaryQty: 1, uomSymbol: 'tab' }))).resolves.toBeDefined();
  });

  it("lets the supplier's order multiple take the item past its need, and no further", async () => {
    const tab = need({ primaryQty: 41, unitPrimaryQty: 1, uomSymbol: 'tab', orderMultiple: 40 });
    const allocate = (uomQty: number) =>
      setup().service.create(
        context(),
        { ...entered, uomId: 'uom-tab', primaryQty: uomQty },
        { uomQty, primaryUomQty: uomQty },
        tab,
        placed,
      );
    await expect(allocate(80)).resolves.toMatchObject({ primaryUomQty: 80 });
    await expect(allocate(120)).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [{ field: 'primaryQty', message: 'At most 80 tab' }] }),
    });
  });

  it('checks a change of scheme that brings more free goods against the need', async () => {
    const { service } = setup(undefined, '0');
    await expect(
      service.update(
        context(),
        allocation({ primaryUomQty: 10, uomQty: 10, uomId: 'uom-tab' }),
        { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, schemeBuyQty: 5, schemeFreeQty: 5 },
        { uomQty: 10, primaryUomQty: 10 },
        need({ primaryQty: 12, unitPrimaryQty: 1, uomSymbol: 'tab' }),
        null,
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'More Than Needed' }) });
  });

  it('never refuses an update that does not raise the quantity', async () => {
    const { service, repository } = setup(undefined, '120');
    await service.update(
      context(),
      allocation({ primaryUomQty: 50, uomQty: 5 }),
      { id: 'pur-1', allocationId: 'alloc-1', contentPrice: null, primaryQty: 40 },
      { uomQty: 4, primaryUomQty: 40 },
      need({ primaryQty: 100 }),
      null,
    );
    expect(repository.sumCoveredQtyForItem).not.toHaveBeenCalled();
    expect(repository.update).toHaveBeenCalled();
  });
});

describe('PurchaseItemAllocationsDomainService sourcing totals', () => {
  const { service } = setup();
  const priced = (unitPrice: bigint | null, uomQty: number, currencyCode = 'INR') => ({
    unitPrice,
    uomQty,
    currencyCode,
  });

  it('totals unit price × quantity in the allocations’ one currency', () => {
    expect(service.sourcedTotal([priced(1250n, 2)], 'OMR')).toEqual({
      sourcedTotal: { currency: 'INR', value: '25.00' },
      hasUnpricedAllocations: false,
    });
  });

  it('shows the priced allocations’ total and flags the unpriced ones, zero across currencies', () => {
    expect(service.sourcedTotal([priced(1250n, 2), priced(null, 1)], 'OMR')).toEqual({
      sourcedTotal: { currency: 'INR', value: '25.00' },
      hasUnpricedAllocations: true,
    });
    expect(service.sourcedTotal([priced(null, 1)], 'OMR')).toEqual({
      sourcedTotal: { currency: 'INR', value: '0.00' },
      hasUnpricedAllocations: true,
    });
    expect(service.sourcedTotal([priced(1250n, 2), priced(100n, 1, 'USD')], 'OMR').sourcedTotal.value).toBe('0.00');
  });

  it('totals zero in the fallback currency for a supplier without allocations', () => {
    expect(service.sourcedTotal([], 'OMR')).toEqual({
      sourcedTotal: { currency: 'OMR', value: '0.000' },
      hasUnpricedAllocations: false,
    });
  });
});

describe('PurchaseItemAllocationsDomainService.openToOrder', () => {
  const { service } = setup();

  it('is what the allocation holds beyond its live schedule lines, never below zero', () => {
    expect(service.openToOrder({ primaryUomQty: 100, scheduledPrimaryQty: 30 }).toNumber()).toBe(70);
    expect(service.openToOrder({ primaryUomQty: 100, scheduledPrimaryQty: 120 }).toNumber()).toBe(0);
  });
});

describe('PurchaseItemAllocationsDomainService.requireQuotedItems', () => {
  const { service } = setup();
  const term = (id: string, purchaseItemId: string | null) => ({
    id,
    purchaseItemId,
    uomId: 'uom-strip',
    currencyCode: 'INR',
    unitPrice: 100n,
    contentUomId: null,
    contentUnitPrice: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
  });

  it('keeps the requested lines that quote a item line', () => {
    expect(service.requireQuotedItems(['sqi-1'], [term('sqi-1', 'pi-1')])).toHaveLength(1);
  });

  it('refuses a requested line that is not posted and valid, or quotes no item line', () => {
    expect(() => service.requireQuotedItems(['sqi-1', 'sqi-2'], [term('sqi-1', 'pi-1')])).toThrow(BadRequestException);
    expect(() => service.requireQuotedItems(['sqi-1'], [term('sqi-1', null)])).toThrow(BadRequestException);
  });
});
