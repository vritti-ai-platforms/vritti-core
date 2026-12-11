import Decimal from '@vritti/api-sdk/decimal';
import 'reflect-metadata';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { PurchaseItemAllocationsDomainRepository } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseItemsDomainRepository } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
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
  purchasingOrganizationId: 'po-org-1',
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
    hasLegalEntityRecord?: boolean;
    otherDesk?: boolean;
    preferredSupplierId?: string | null;
    price?: {
      unitPrice: bigint;
      currencyCode: string;
      schemeBuyQty: number | null;
      schemeFreeQty: number | null;
    } | null;
    allocatedToPreferred?: boolean;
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
    createMany: jest.fn().mockResolvedValue([]),
    findForItemsAndSuppliers: jest
      .fn()
      .mockResolvedValue(options.allocatedToPreferred ? [{ purchaseItemId: 'pi-1', supplierId: 'sup-pref' }] : []),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const assertSourced = jest.fn();
  const item = {
    id: 'pi-1',
    siteId: 'site-3',
    inventoryItemId: 'item-1',
    inventoryItemName: 'Paracetamol',
    primaryUomId: 'uom-tab',
    primaryUomSymbol: 'tab',
    primaryQty: 95,
    allocatedPrimaryQty: '0',
    neededBy: '2027-02-01',
    releasedAt: options.releasedAt ?? null,
    isCallersGroup: !options.otherDesk,
  };
  const findPreferredAtSite = jest.fn().mockResolvedValue(
    new Map(
      options.preferredSupplierId === null
        ? []
        : [
            [
              'item-1',
              {
                inventoryItemId: 'item-1',
                supplierId: options.preferredSupplierId ?? 'sup-pref',
                supplierItemId: 'si-1',
                uomId: 'uom-strip',
                validFrom: null,
                validTo: null,
              },
            ],
          ],
    ),
  );
  const resolvePriceForOrderLine = jest
    .fn()
    .mockResolvedValue(
      options.price === undefined
        ? { unitPrice: 250n, currencyCode: 'INR', schemeBuyQty: null, schemeFreeQty: null }
        : options.price,
    );
  const findPurchasingSnapshot = jest.fn().mockResolvedValue({
    enrollmentId: null,
    isActive: true,
    isSupplierActive: true,
    purchasingBlocked: options.purchasingBlocked ?? false,
    legalEntityId: 'le-b',
    hasLegalEntityRecord: options.hasLegalEntityRecord ?? true,
    currencyCode: 'INR',
    currencyCodes: ['INR'],
    purchaseType: options.purchaseType ?? 'STANDARD',
  });
  const allocationsRepositoryWithGuards = {
    ...allocationsRepository,
    findOnPurchaseOrThrow: PurchaseItemAllocationsDomainRepository.prototype.findOnPurchaseOrThrow,
    assertEnteredAllowed: PurchaseItemAllocationsDomainRepository.prototype.assertEnteredAllowed,
  } as unknown as PurchaseItemAllocationsDomainRepository;
  const service = new PurchasesAllocationsService(
    { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService,
    {
      findDetailOrThrow: jest.fn().mockResolvedValue(purchase),
      requireSiteOf: PurchasesDomainRepository.prototype.requireSiteOf,
    } as unknown as PurchasesDomainRepository,
    {
      findOnPurchaseOrThrow: jest.fn().mockResolvedValue(item),
      findManyOnPurchaseOrThrow: jest
        .fn()
        .mockResolvedValue([item, { ...item, id: 'pi-2', inventoryItemId: 'item-2' }]),
    } as unknown as PurchaseItemsDomainRepository,
    new PurchaseItemAllocationsDomainService(allocationsRepositoryWithGuards),
    allocationsRepositoryWithGuards,
    {
      findByIdOrThrow: jest.fn().mockResolvedValue({ id: 'sup-1' }),
    } as unknown as SuppliersDomainService,
    {
      findPurchasingSnapshot,
      requireActiveSnapshot: SupplierTermsDomainService.prototype.requireActiveSnapshot,
      purchasableProblemOf: SupplierTermsDomainService.prototype.purchasableProblemOf,
    } as unknown as SupplierTermsDomainService,
    { assertSourced } as unknown as PurchasingRulesService,
    {} as SupplierQuotationsDomainService,
    {
      resolveFactors: jest.fn().mockResolvedValue({ get: () => new Decimal(10) }),
      findUnitRatios: jest.fn().mockResolvedValue([{ uomId: 'uom-strip', symbol: 'strip' }]),
    } as unknown as UomConversionsDomainService,
    Object.assign(Object.create(InventoryItemSitesDomainRepository.prototype), {
      countAtSite: jest.fn().mockResolvedValue({ requested: 1, carried: 1, blocked: options.itemBlocked ? 1 : 0 }),
      findBlockedItemIds: jest.fn().mockResolvedValue(options.itemBlocked ? ['item-1'] : []),
    }) as InventoryItemSitesDomainRepository,
    { assertCallersGroup: PurchaseItemsDomainService.prototype.assertCallersGroup } as PurchaseItemsDomainService,
    { findPreferredAtSite } as unknown as SupplierItemsDomainService,
    { resolvePriceForOrderLine } as unknown as SupplierItemPricesDomainService,
  );
  return {
    service,
    allocationsRepository,
    findPurchasingSnapshot,
    assertSourced,
    findPreferredAtSite,
    resolvePriceForOrderLine,
  };
}

const sites = [{ siteId: 'site-3', legalEntityId: 'le-b', currencyCode: 'OMR', timezone: 'Asia/Muscat' }];

const dto = {
  id: 'pur-1',
  purchaseItemId: 'pi-1',
  supplierId: 'sup-1',
  uomId: 'uom-strip',
  primaryQty: 100,
  unitPrice: { currency: 'INR' as const, value: '1.00' },
};

describe('PurchasesAllocationsService', () => {
  it("allocates to a supplier orderable at the item's site, in the site's legal entity, carrying the supplier", async () => {
    const { service, allocationsRepository, findPurchasingSnapshot } = setup();
    await service.create(dto, sites);
    expect(findPurchasingSnapshot).toHaveBeenCalledWith('sup-1', 'site-3', {
      purchasingOrganizationId: 'po-org-1',
      legalEntityId: 'le-b',
    });
    expect(allocationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseItemId: 'pi-1', supplierId: 'sup-1', unitPrice: 100n }),
    );
  });

  it('caps an allocation at the item’s need, rounded up to a whole strip', async () => {
    const { service, allocationsRepository } = setup({ otherPrimaryQty: '30' });
    await service.create({ ...dto, primaryQty: 70 }, sites);
    expect(allocationsRepository.create).toHaveBeenCalledWith(expect.objectContaining({ primaryUomQty: 70 }));
    await expect(
      setup({ otherPrimaryQty: '30' }).service.create({ ...dto, primaryQty: 80 }, sites),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'More Than Needed',
        detail: '"Paracetamol" needs 95 tab and 30 tab is already allocated, so at most 7 strip can be allocated.',
      }),
    });
  });

  it('refuses a quantity that is not an exact number of the unit it is ordered in', async () => {
    const { service, allocationsRepository } = setup();
    await expect(service.create({ ...dto, primaryQty: 70.005 }, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Inexact Quantity' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('refuses an allocation to a supplier blocked from purchasing', async () => {
    const { service, allocationsRepository } = setup({ purchasingBlocked: true });
    await expect(service.create(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Blocked' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it("refuses a supplier not enrolled in the item site's legal entity", async () => {
    const { service, allocationsRepository } = setup({ hasLegalEntityRecord: false });
    await expect(service.create(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Not In Legal Entity' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('refuses allocating an item the site has blocked buying', async () => {
    const { service, allocationsRepository } = setup({ itemBlocked: true });
    await expect(service.create(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Purchasing Blocked' }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('lets a direct purchase supplier be allocated without a price', async () => {
    const { service, allocationsRepository } = setup({ purchaseType: 'DIRECT_PURCHASE' });
    await service.create({ ...dto, unitPrice: undefined }, sites);
    expect(allocationsRepository.create).toHaveBeenCalledWith(expect.objectContaining({ unitPrice: null }));
  });

  it("refuses allocating or removing for another desk's item", async () => {
    const { service, allocationsRepository } = setup({ otherDesk: true });
    await expect(service.create(dto, sites)).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({ label: 'Another Desk’s Items' }),
    });
    await expect(service.delete('pur-1', 'alloc-1', sites)).rejects.toMatchObject({ status: 403 });
    expect(allocationsRepository.delete).not.toHaveBeenCalled();
  });

  it('refuses allocating or removing once the item is released', async () => {
    const { service, allocationsRepository } = setup({ releasedAt: new Date() });
    await expect(service.create(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Allocations Locked' }),
    });
    await expect(service.delete('pur-1', 'alloc-1', sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Allocations Locked' }),
    });
    expect(allocationsRepository.delete).not.toHaveBeenCalled();
  });

  it('removes an allocation of an unreleased item', async () => {
    const { service, allocationsRepository } = setup();
    const result = await service.delete('pur-1', 'alloc-1', sites);
    expect(allocationsRepository.delete).toHaveBeenCalledWith('alloc-1');
    expect(result.message).toBe('Allocation removed from "PUR-202611-0001".');
  });
});

describe('PurchasesAllocationsService.update', () => {
  it("checks a new unit against the site's supplier-item rule, as allocating does", async () => {
    const { service, assertSourced, allocationsRepository } = setup();
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', uomId: 'uom-box', primaryQty: 10 }, sites);
    expect(assertSourced).toHaveBeenCalledWith(
      'sup-1',
      'site-3',
      [{ inventoryItemId: 'item-1', uomId: 'uom-box', onDate: '2027-02-01' }],
      'uomId',
    );
    expect(allocationsRepository.update).toHaveBeenCalled();
  });

  it('refuses a new unit the rule refuses', async () => {
    const { service, assertSourced, allocationsRepository } = setup();
    assertSourced.mockRejectedValue(new Error('Not a supplier item'));
    await expect(
      service.update({ id: 'pur-1', allocationId: 'alloc-1', uomId: 'uom-box', primaryQty: 10 }, sites),
    ).rejects.toThrow('Not a supplier item');
    expect(allocationsRepository.update).not.toHaveBeenCalled();
  });

  it('leaves the rule alone while the unit stays', async () => {
    const { service, assertSourced } = setup();
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', primaryQty: 10 }, sites);
    expect(assertSourced).not.toHaveBeenCalled();
  });
});

describe('PurchasesAllocationsService.createFromPreferred', () => {
  const fromPreferred = { id: 'pur-1', purchaseItemIds: ['pi-1', 'pi-2'] };

  it('allocates what each item still needs to its preferred supplier on its needed-by date, at the price there', async () => {
    const { service, allocationsRepository, findPreferredAtSite, resolvePriceForOrderLine } = setup();
    const result = await service.createFromPreferred(fromPreferred, sites);
    expect(findPreferredAtSite).toHaveBeenCalledWith('site-3', [
      { inventoryItemId: 'item-1', onDate: '2027-02-01' },
      { inventoryItemId: 'item-2', onDate: '2027-02-01' },
    ]);
    expect(resolvePriceForOrderLine).toHaveBeenCalledWith(
      'si-1',
      { siteId: 'site-3', purchasingOrgId: 'po-org-1' },
      '2027-02-01',
    );
    expect(allocationsRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        purchaseItemId: 'pi-1',
        supplierId: 'sup-pref',
        uomId: 'uom-strip',
        uomQty: 10,
        primaryUomQty: 100,
        unitPrice: 250n,
      }),
    ]);
    expect(result.message).toBe('1 item allocated, 1 skipped.');
  });

  it('skips an item already allocated to its preferred supplier, refusing when nothing is left', async () => {
    const { service, allocationsRepository } = setup({ allocatedToPreferred: true });
    await expect(service.createFromPreferred(fromPreferred, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing to Allocate' }),
    });
    expect(allocationsRepository.createMany).not.toHaveBeenCalled();
  });

  it('skips an item without a price unless the supplier invoice prices it', async () => {
    await expect(setup({ price: null }).service.createFromPreferred(fromPreferred, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing to Allocate' }),
    });
    const direct = setup({ price: null, purchaseType: 'DIRECT_PURCHASE' });
    await direct.service.createFromPreferred(fromPreferred, sites);
    expect(direct.allocationsRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ unitPrice: null, currencyCode: 'INR' }),
    ]);
  });

  it('skips an item its site has blocked buying', async () => {
    await expect(setup({ itemBlocked: true }).service.createFromPreferred(fromPreferred, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing to Allocate' }),
    });
  });
});
