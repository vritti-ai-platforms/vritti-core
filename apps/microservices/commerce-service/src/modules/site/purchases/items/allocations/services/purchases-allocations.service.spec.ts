import Decimal from '@vritti/api-sdk/decimal';
import 'reflect-metadata';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { PurchaseItemAllocationsDomainRepository } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseItemsDomainRepository } from '@domain/purchase-items/repositories/purchase-items.repository';
import type { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import type { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchasesAllocationsService } from './purchases-allocations.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = {
  id: 'pur-1',
  purchaseNumber: 'PUR-202611-0001',
  siteId: 'site-1',
  status: 'OPEN',
  quotationsRequired: false,
  receivingClosedAt: null,
};

function setup(
  options: {
    purchasingBlocked?: boolean;
    itemBlocked?: boolean;
    releasedAt?: Date | null;
    purchaseType?: string;
    otherPrimaryQty?: string;
  } = {},
) {
  const allocationsRepository = {
    findForItemAndSupplier: jest.fn().mockResolvedValue(undefined),
    sumCoveredQtyForItem: jest.fn().mockResolvedValue(options.otherPrimaryQty ?? '0'),
    findDetailOnPurchase: jest.fn().mockResolvedValue({
      id: 'alloc-1',
      purchaseItemId: 'pi-1',
      supplierId: 'sup-1',
      supplierName: 'Acme',
      inventoryItemName: 'Paracetamol',
      currencyCode: 'INR',
      unitPrice: 100n,
      uomId: 'uom-strip',
      uomQty: 1,
      primaryUomQty: 10,
      schemeBuyQty: null,
      schemeFreeQty: null,
      hasScheme: false,
      freePrimaryQty: 0,
      supplierQuotationItemId: null,
    }),
    create: jest.fn().mockResolvedValue({ id: 'alloc-1' }),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const assertSourced = jest.fn();
  const findPurchasingSnapshot = jest.fn().mockResolvedValue({
    enrollmentId: 'enr-1',
    isActive: true,
    isSupplierActive: true,
    purchasingBlocked: options.purchasingBlocked ?? false,
    purchaseType: options.purchaseType ?? 'STANDARD',
    approvalEnabled: false,
    approvalThreshold: null,
    qualityCheckEnabled: false,
    approverUserIds: [],
  });
  const allocationsRepositoryWithGuards = {
    ...allocationsRepository,
    findOnPurchaseOrThrow: PurchaseItemAllocationsDomainRepository.prototype.findOnPurchaseOrThrow,
    assertEnteredAllowed: PurchaseItemAllocationsDomainRepository.prototype.assertEnteredAllowed,
  } as unknown as PurchaseItemAllocationsDomainRepository;
  const service = new PurchasesAllocationsService(
    { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService,
    { findDetailOrThrow: jest.fn().mockResolvedValue(purchase) } as unknown as PurchasesDomainRepository,
    {
      findOnPurchaseOrThrow: jest.fn().mockResolvedValue({
        id: 'pi-1',
        inventoryItemId: 'item-1',
        inventoryItemName: 'Paracetamol',
        primaryUomId: 'uom-tab',
        primaryUomSymbol: 'tab',
        primaryQty: 95,
        releasedAt: options.releasedAt ?? null,
      }),
    } as unknown as PurchaseItemsDomainRepository,
    new PurchaseItemAllocationsDomainService(allocationsRepositoryWithGuards),
    allocationsRepositoryWithGuards,
    {
      findByIdOrThrow: jest.fn().mockResolvedValue({ id: 'sup-1', currencyCode: 'INR', currencyCodes: ['INR'] }),
    } as unknown as SuppliersDomainService,
    {
      findPurchasingSnapshot,
      requireActiveSnapshot: SupplierEnrollmentsDomainService.prototype.requireActiveSnapshot,
    } as unknown as SupplierEnrollmentsDomainService,
    { assertSourced } as unknown as PurchasingRulesService,
    {} as SupplierQuotationsDomainService,
    {
      resolveFactors: jest.fn().mockResolvedValue({ get: () => new Decimal(10) }),
      findUnitRatios: jest.fn().mockResolvedValue([{ uomId: 'uom-strip', symbol: 'strip' }]),
    } as unknown as UomConversionsDomainService,
    Object.assign(Object.create(InventoryItemSitesDomainRepository.prototype), {
      countAtSite: jest.fn().mockResolvedValue({ requested: 1, carried: 1, blocked: options.itemBlocked ? 1 : 0 }),
    }) as InventoryItemSitesDomainRepository,
  );
  return { service, allocationsRepository, findPurchasingSnapshot, assertSourced };
}

const dto = {
  id: 'pur-1',
  purchaseItemId: 'pi-1',
  supplierId: 'sup-1',
  uomId: 'uom-strip',
  primaryQty: 100,
  unitPrice: { currency: 'INR' as const, value: '1.00' },
};

describe('PurchasesAllocationsService', () => {
  it('allocates to a supplier actively enrolled at the purchase’s site, carrying the supplier on the allocation', async () => {
    const { service, allocationsRepository, findPurchasingSnapshot } = setup();
    await service.create(dto);
    expect(findPurchasingSnapshot).toHaveBeenCalledWith('sup-1', 'site-1');
    expect(allocationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseItemId: 'pi-1', supplierId: 'sup-1', unitPrice: 100n }),
    );
  });

  it('caps an allocation at the item’s need, rounded up to a whole strip', async () => {
    const { service, allocationsRepository } = setup({ otherPrimaryQty: '30' });
    await service.create({ ...dto, primaryQty: 70 });
    expect(allocationsRepository.create).toHaveBeenCalledWith(expect.objectContaining({ primaryUomQty: 70 }));
    await expect(setup({ otherPrimaryQty: '30' }).service.create({ ...dto, primaryQty: 80 })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'More Than Needed',
        detail: '"Paracetamol" needs 95 tab and 30 tab is already allocated, so at most 7 strip can be allocated.',
      }),
    });
  });

  it('refuses a quantity that is not an exact number of the unit it is ordered in', async () => {
    const { service, allocationsRepository } = setup();
    await expect(service.create({ ...dto, primaryQty: 70.005 })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Inexact Quantity' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('refuses an allocation to a supplier blocked from purchasing', async () => {
    const { service, allocationsRepository } = setup({ purchasingBlocked: true });
    await expect(service.create(dto)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Blocked' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('refuses allocating an item the site has blocked buying', async () => {
    const { service, allocationsRepository } = setup({ itemBlocked: true });
    await expect(service.create(dto)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Purchasing Blocked' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('lets a direct purchase supplier be allocated without a price', async () => {
    const { service, allocationsRepository } = setup({ purchaseType: 'DIRECT_PURCHASE' });
    await service.create({ ...dto, unitPrice: undefined });
    expect(allocationsRepository.create).toHaveBeenCalledWith(expect.objectContaining({ unitPrice: null }));
  });

  it('refuses allocating or removing once the item is released', async () => {
    const { service, allocationsRepository } = setup({ releasedAt: new Date() });
    await expect(service.create(dto)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Allocations Locked' }),
    });
    await expect(service.delete('pur-1', 'alloc-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Allocations Locked' }),
    });
    expect(allocationsRepository.delete).not.toHaveBeenCalled();
  });

  it('removes an allocation of an unreleased item', async () => {
    const { service, allocationsRepository } = setup();
    const result = await service.delete('pur-1', 'alloc-1');
    expect(allocationsRepository.delete).toHaveBeenCalledWith('alloc-1');
    expect(result.message).toBe('Allocation removed from "PUR-202611-0001".');
  });
});

describe('PurchasesAllocationsService.update', () => {
  it("checks a new unit against the site's supplier-item rule, as allocating does", async () => {
    const { service, assertSourced, allocationsRepository } = setup();
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', uomId: 'uom-box', primaryQty: 10 });
    expect(assertSourced).toHaveBeenCalledWith(
      'sup-1',
      'site-1',
      [{ inventoryItemId: 'item-1', uomId: 'uom-box' }],
      'uomId',
    );
    expect(allocationsRepository.update).toHaveBeenCalled();
  });

  it('refuses a new unit the rule refuses', async () => {
    const { service, assertSourced, allocationsRepository } = setup();
    assertSourced.mockRejectedValue(new Error('Not a supplier item'));
    await expect(
      service.update({ id: 'pur-1', allocationId: 'alloc-1', uomId: 'uom-box', primaryQty: 10 }),
    ).rejects.toThrow('Not a supplier item');
    expect(allocationsRepository.update).not.toHaveBeenCalled();
  });

  it('leaves the rule alone while the unit stays', async () => {
    const { service, assertSourced } = setup();
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', primaryQty: 10 });
    expect(assertSourced).not.toHaveBeenCalled();
  });
});
