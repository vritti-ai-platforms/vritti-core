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
import type { InternalSupplier } from '@domain/suppliers/repositories/suppliers.repository';
import type { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { PurchaseWay } from '@/db/schema/purchase-controls';
import type { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchasesAllocationsService } from './purchases-allocations.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = {
  id: 'pur-1',
  purchaseNumber: 'PUR-202611-0001',
  purchasingOrganizationId: 'po-org-1',
  status: 'OPEN',
  approvalStatus: 'APPROVED',
  quotationsRequired: false,
  receivingClosedAt: null,
};

const standardWay: PurchaseWay = {
  confirmation: 'NONE',
  invoicing: 'SUPPLIER_INVOICE',
  ordering: 'ORDER_REQUIRED',
  fromOwnSite: false,
};
const directPurchaseWay: PurchaseWay = {
  confirmation: 'NONE',
  invoicing: 'INVOICE_WITH_GOODS',
  ordering: 'RECEIPT_WITHOUT_ORDER_ALLOWED',
  fromOwnSite: false,
};

function setup(
  options: {
    purchasingBlocked?: boolean;
    itemBlocked?: boolean;
    releasedAt?: Date | null;
    purchaseWay?: PurchaseWay;
    otherPrimaryQty?: string;
    hasLegalEntityRecord?: boolean;
    otherDesk?: boolean;
    preferredSupplierId?: string | null;
    price?: {
      unitPrice: bigint;
      currencyCode: string;
      schemeBuyQty: number | null;
      schemeFreeQty: number | null;
      contentUomId: string | null;
      contentUnitPrice: bigint | null;
      scales: { fromQty: number; unitPrice: string; contentUnitPrice: string | null }[];
    } | null;
    allocatedToPreferred?: boolean;
    defaultOrderDate?: string | null;
    allocationOrderDate?: string | null;
    isManualPrice?: boolean;
    internal?: InternalSupplier;
    // Why the catalog of one of our own sites does not sell the item; it does when left out
    notSold?: string;
    // The quoted items the site's sourcing rules don't allow
    unsourced?: string[];
  } = {},
) {
  const suppliersService = {
    findByIdOrThrow: jest
      .fn()
      .mockResolvedValue({ id: 'sup-1', supplyingSiteId: options.internal ? options.internal.siteId : null }),
    findInternal: jest.fn().mockResolvedValue(options.internal),
    assertInternalSupplies: jest.fn(),
  };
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
      contentUomId: null,
      contentUnitPrice: null,
      uomId: 'uom-strip',
      uomQty: 1,
      primaryUomQty: 10,
      schemeBuyQty: null,
      schemeFreeQty: null,
      hasScheme: false,
      freePrimaryQty: 0,
      supplierQuotationItemId: null,
      isManualPrice: options.isManualPrice ?? false,
      orderDate: options.allocationOrderDate ?? null,
      releasedAt: options.releasedAt ?? null,
      releasedBy: null,
    }),
    create: jest.fn().mockResolvedValue({ id: 'alloc-1' }),
    createMany: jest.fn().mockResolvedValue([]),
    findForItemsAndSuppliers: jest
      .fn()
      .mockResolvedValue(options.allocatedToPreferred ? [{ purchaseItemId: 'pi-1', supplierId: 'sup-pref' }] : []),
    update: jest.fn(),
    delete: jest.fn(),
    findByItemIds: jest.fn().mockResolvedValue([]),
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
    defaultOrderDate: options.defaultOrderDate ?? null,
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
  const resolvePriceForOrderLine = jest.fn().mockResolvedValue(
    options.price === undefined
      ? {
          unitPrice: 250n,
          contentUomId: null,
          contentUnitPrice: null,
          currencyCode: 'INR',
          schemeBuyQty: null,
          schemeFreeQty: null,
          scales: [],
        }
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
    purchaseWay: options.purchaseWay ?? standardWay,
  });
  const allocationsRepositoryWithGuards = {
    ...allocationsRepository,
    findOnPurchaseOrThrow: PurchaseItemAllocationsDomainRepository.prototype.findOnPurchaseOrThrow,
    assertEnteredAllowed: PurchaseItemAllocationsDomainRepository.prototype.assertEnteredAllowed,
  } as unknown as PurchaseItemAllocationsDomainRepository;
  const findSaleRefusals = jest.fn((requests: unknown[]) =>
    Promise.resolve(requests.map(() => (options.notSold ? options.notSold : null))),
  );
  const findSupplyPrices = jest.fn().mockResolvedValue([{ kind: 'NONE', reason: 'Priced on its order' }]);
  const service = new PurchasesAllocationsService(
    { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService,
    {
      findDetailOrThrow: jest.fn().mockResolvedValue(purchase),
      requireSiteOf: PurchasesDomainRepository.prototype.requireSiteOf,
      assertApproved: PurchasesDomainRepository.prototype.assertApproved,
      notApprovedDetail: PurchasesDomainRepository.prototype.notApprovedDetail,
    } as unknown as PurchasesDomainRepository,
    {
      findOnPurchaseOrThrow: jest.fn().mockResolvedValue(item),
      findManyOnPurchaseOrThrow: jest
        .fn()
        .mockResolvedValue([item, { ...item, id: 'pi-2', inventoryItemId: 'item-2' }]),
      findByPurchaseId: jest.fn().mockResolvedValue([item, { ...item, id: 'pi-2', inventoryItemId: 'item-2' }]),
    } as unknown as PurchaseItemsDomainRepository,
    new PurchaseItemAllocationsDomainService(allocationsRepositoryWithGuards),
    allocationsRepositoryWithGuards,
    suppliersService as unknown as SuppliersDomainService,
    {
      findPurchasingSnapshot,
      requireActiveSnapshot: SupplierTermsDomainService.prototype.requireActiveSnapshot,
      purchasableProblemOf: SupplierTermsDomainService.prototype.purchasableProblemOf,
    } as unknown as SupplierTermsDomainService,
    {
      assertSourced,
      findUnsourcedItemIds: jest.fn().mockResolvedValue(new Set(options.unsourced ?? [])),
    } as unknown as PurchasingRulesService,
    {
      findLineIdsForPurchase: jest.fn().mockResolvedValue(['line-1', 'line-2']),
      findPostedItemsForPurchase: jest.fn().mockResolvedValue([quoted('line-1', 'pi-1'), quoted('line-2', 'pi-2')]),
    } as unknown as SupplierQuotationsDomainService,
    {
      resolveFactors: jest.fn().mockResolvedValue({ get: () => new Decimal(10) }),
      findUnitRatios: jest.fn().mockResolvedValue([{ uomId: 'uom-strip', symbol: 'strip', decimals: 0 }]),
      assertQuantitiesFit: jest.fn(),
      priceAtUsualContent: jest.fn((_itemId, _uomId, entered) => Promise.resolve({ ...entered, contentPrice: null })),
      findContentPrices: jest.fn((lines) => Promise.resolve(lines.map(() => null))),
    } as unknown as UomConversionsDomainService,
    Object.assign(Object.create(InventoryItemSitesDomainRepository.prototype), {
      countAtSite: jest.fn().mockResolvedValue({ requested: 1, carried: 1, blocked: options.itemBlocked ? 1 : 0 }),
      findBlockedItemIds: jest.fn().mockResolvedValue(options.itemBlocked ? ['item-1'] : []),
    }) as InventoryItemSitesDomainRepository,
    { assertCallersGroup: PurchaseItemsDomainService.prototype.assertCallersGroup } as PurchaseItemsDomainService,
    {
      findPreferredAtSite,
      findByItemAndUnit: jest.fn().mockResolvedValue({ id: 'si-1' }),
      findTermsAtSite: jest.fn().mockResolvedValue(new Map()),
    } as unknown as SupplierItemsDomainService,
    { resolvePriceForOrderLine } as unknown as SupplierItemPricesDomainService,
    {
      todayAt: () => '2026-12-15',
      assertOrderDateNotAhead: PurchaseOrderingService.prototype.assertOrderDateNotAhead,
    } as unknown as PurchaseOrderingService,
    { findSaleRefusals, findSupplyPrices } as unknown as InternalSupplyService,
  );
  return {
    service,
    item,
    allocationsRepository,
    findPurchasingSnapshot,
    assertSourced,
    findPreferredAtSite,
    resolvePriceForOrderLine,
    suppliersService,
    findSaleRefusals,
    findSupplyPrices,
  };
}

function quoted(id: string, purchaseItemId: string) {
  return {
    id,
    quotationId: 'q-1',
    supplierId: 'sup-1',
    purchaseItemId,
    inventoryItemId: purchaseItemId.replace('pi', 'item'),
    uomId: 'uom-strip',
    currencyCode: 'INR',
    unitPrice: 250n,
    contentUomId: null,
    contentUnitPrice: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
    scales: [],
  };
}

const sites = [
  { siteId: 'site-3', legalEntityId: 'le-b', currencyCode: 'OMR', timezone: 'Asia/Muscat', registrationId: null },
];

const dto = {
  id: 'pur-1',
  purchaseItemId: 'pi-1',
  supplierId: 'sup-1',
  uomId: 'uom-strip',
  primaryQty: 100,
  unitPrice: { currency: 'INR' as const, value: '1.00' },
  siteTaxContexts: [],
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

  it('refuses a price on a stock transfer from one of our sites', async () => {
    const internal = { id: 'sup-1', code: 'site-1', siteId: 'site-1', legalEntityId: 'le-b' };
    const { service, allocationsRepository, suppliersService } = setup({
      purchaseWay: { ...standardWay, fromOwnSite: true },
      internal,
    });
    await expect(service.create(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'No Price From Our Own Sites' }),
    });
    expect(suppliersService.assertInternalSupplies).not.toHaveBeenCalled();
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('refuses one of our sites whose catalog does not sell the item', async () => {
    const { service, allocationsRepository, findSaleRefusals } = setup({
      purchaseWay: { ...standardWay, fromOwnSite: true },
      internal: { id: 'sup-1', code: 'site-1', siteId: 'site-1', legalEntityId: 'le-a' },
      price: null,
      notSold: 'Not on sale in "Intercompany"',
    });
    await expect(service.create({ ...dto, unitPrice: undefined }, sites)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Not On Sale',
        errors: [{ field: 'supplierId', message: 'Not on sale in "Intercompany"' }],
      }),
    });
    expect(findSaleRefusals).toHaveBeenCalledWith(
      [{ receivingSiteId: 'site-3', supplyingSiteId: 'site-1', inventoryItemId: 'item-1' }],
      [],
    );
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it("checks an unpriced stock transfer against the supplying site, in the item site's legal entity", async () => {
    const internal = { id: 'sup-1', code: 'site-1', siteId: 'site-1', legalEntityId: 'le-b' };
    const { service, suppliersService } = setup({
      purchaseWay: { ...standardWay, fromOwnSite: true },
      internal,
      price: null,
    });
    await service.create({ ...dto, unitPrice: undefined }, sites);
    expect(suppliersService.assertInternalSupplies).toHaveBeenCalledWith(
      internal,
      { siteId: 'site-3', legalEntityId: 'le-b', inventoryItemId: 'item-1', uomId: 'uom-strip' },
      'supplierId',
    );
  });

  it('lets a direct purchase supplier be allocated without a price', async () => {
    const { service, allocationsRepository } = setup({ purchaseWay: directPurchaseWay, price: null });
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

  it('refuses changing or removing a released allocation, while the rest of the item can still be allocated', async () => {
    const { service, allocationsRepository } = setup({ releasedAt: new Date() });
    await expect(service.update({ id: 'pur-1', allocationId: 'alloc-1', primaryQty: 10 }, sites)).rejects.toMatchObject(
      {
        response: expect.objectContaining({ label: 'Allocation Released' }),
      },
    );
    await expect(service.delete('pur-1', 'alloc-1', sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Allocation Released' }),
    });
    expect(allocationsRepository.update).not.toHaveBeenCalled();
    expect(allocationsRepository.delete).not.toHaveBeenCalled();
    await service.create(dto, sites);
    expect(allocationsRepository.create).toHaveBeenCalled();
  });

  it("prices an allocation without an entered price from the supplier's list on its order date", async () => {
    const { service, allocationsRepository, assertSourced, resolvePriceForOrderLine } = setup();
    await service.create({ ...dto, unitPrice: undefined, orderDate: '2026-12-01' }, sites);
    expect(assertSourced).toHaveBeenCalledWith(
      'sup-1',
      'site-3',
      [{ inventoryItemId: 'item-1', uomId: 'uom-strip', onDate: '2026-12-01' }],
      'supplierId',
    );
    expect(resolvePriceForOrderLine).toHaveBeenCalledWith(
      'si-1',
      { siteId: 'site-3', purchasingOrgId: 'po-org-1' },
      '2026-12-01',
    );
    expect(allocationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ orderDate: '2026-12-01', unitPrice: 250n, isManualPrice: false }),
    );
  });

  it('prices it at the quantity break its quantity reaches', async () => {
    // 2.50 a strip, 0.01 from the first strip up: any quantity allocated reaches the break
    const { service, allocationsRepository } = setup({
      price: {
        unitPrice: 250n,
        contentUomId: null,
        contentUnitPrice: null,
        currencyCode: 'INR',
        schemeBuyQty: null,
        schemeFreeQty: null,
        scales: [{ fromQty: 0.001, unitPrice: '1', contentUnitPrice: null }],
      },
    });
    await service.create({ ...dto, unitPrice: undefined }, sites);
    expect(allocationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ unitPrice: 1n, isManualPrice: false }),
    );
  });

  it("takes the item's default order date when none is sent, keeping an entered price", async () => {
    const { service, allocationsRepository, assertSourced, resolvePriceForOrderLine } = setup({
      defaultOrderDate: '2026-12-03',
    });
    await service.create(dto, sites);
    expect(assertSourced).toHaveBeenCalledWith(
      'sup-1',
      'site-3',
      [{ inventoryItemId: 'item-1', uomId: 'uom-strip', onDate: '2026-12-03' }],
      'supplierId',
    );
    expect(resolvePriceForOrderLine).not.toHaveBeenCalled();
    expect(allocationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ orderDate: '2026-12-03', unitPrice: 100n, isManualPrice: true }),
    );
  });

  it('refuses an order date after today at the site', async () => {
    const { service, allocationsRepository } = setup();
    await expect(service.create({ ...dto, orderDate: '2026-12-16' }, sites)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Future Order Date',
        errors: [{ field: 'orderDate', message: "Order date can't be in the future" }],
      }),
    });
    expect(allocationsRepository.create).not.toHaveBeenCalled();
  });

  it('removes an unreleased allocation', async () => {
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
      [{ inventoryItemId: 'item-1', uomId: 'uom-box', onDate: '2026-12-15' }],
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

  it('re-prices a list-priced allocation on its new order date, checking the rule on that day', async () => {
    const { service, assertSourced, allocationsRepository, resolvePriceForOrderLine } = setup({
      price: {
        unitPrice: 300n,
        contentUomId: null,
        contentUnitPrice: null,
        currencyCode: 'INR',
        schemeBuyQty: null,
        schemeFreeQty: null,
        scales: [],
      },
    });
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', orderDate: '2026-12-02' }, sites);
    expect(assertSourced).toHaveBeenCalledWith(
      'sup-1',
      'site-3',
      [{ inventoryItemId: 'item-1', uomId: 'uom-strip', onDate: '2026-12-02' }],
      'orderDate',
    );
    expect(resolvePriceForOrderLine).toHaveBeenCalledWith(
      'si-1',
      { siteId: 'site-3', purchasingOrgId: 'po-org-1' },
      '2026-12-02',
    );
    expect(allocationsRepository.update).toHaveBeenCalledWith(
      'alloc-1',
      expect.objectContaining({ orderDate: '2026-12-02', unitPrice: 300n }),
    );
  });

  it('keeps a hand-entered price when the order date changes', async () => {
    const { service, allocationsRepository, resolvePriceForOrderLine } = setup({ isManualPrice: true });
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', orderDate: '2026-12-02' }, sites);
    expect(resolvePriceForOrderLine).not.toHaveBeenCalled();
    expect(allocationsRepository.update).toHaveBeenCalledWith(
      'alloc-1',
      expect.objectContaining({ orderDate: '2026-12-02', unitPrice: 100n }),
    );
  });

  it('leaves the rule alone while the unit stays', async () => {
    const { service, assertSourced } = setup();
    await service.update({ id: 'pur-1', allocationId: 'alloc-1', primaryQty: 10 }, sites);
    expect(assertSourced).not.toHaveBeenCalled();
  });
});

describe('PurchasesAllocationsService.createFromPreferred', () => {
  const fromPreferred = { id: 'pur-1', purchaseItemIds: ['pi-1', 'pi-2'], siteTaxContexts: [] };

  it('allocates what each item still needs to its preferred supplier as of today, at the price there', async () => {
    const { service, allocationsRepository, findPreferredAtSite, resolvePriceForOrderLine } = setup();
    const result = await service.createFromPreferred(fromPreferred, sites);
    expect(findPreferredAtSite).toHaveBeenCalledWith('site-3', 'le-b', [
      { inventoryItemId: 'item-1', onDate: '2026-12-15' },
      { inventoryItemId: 'item-2', onDate: '2026-12-15' },
    ]);
    expect(resolvePriceForOrderLine).toHaveBeenCalledWith(
      'si-1',
      { siteId: 'site-3', purchasingOrgId: 'po-org-1' },
      '2026-12-15',
    );
    expect(allocationsRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({
        purchaseItemId: 'pi-1',
        supplierId: 'sup-pref',
        uomId: 'uom-strip',
        uomQty: 10,
        primaryUomQty: 100,
        unitPrice: 250n,
        contentUomId: null,
        contentUnitPrice: null,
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
    const direct = setup({ price: null, purchaseWay: directPurchaseWay });
    await direct.service.createFromPreferred(fromPreferred, sites);
    expect(direct.allocationsRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ unitPrice: null, currencyCode: 'INR' }),
    ]);
  });

  it('skips an item the catalog of its preferred supplier, one of our sites, does not sell', async () => {
    const options = {
      price: null,
      purchaseWay: { ...standardWay, fromOwnSite: true },
      internal: { id: 'sup-pref', code: 'site-1', siteId: 'site-1', legalEntityId: 'le-b' },
    };
    await expect(
      setup({ ...options, notSold: 'Not on sale in "Intercompany"' }).service.createFromPreferred(fromPreferred, sites),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Nothing to Allocate' }) });
    const sold = setup(options);
    await sold.service.createFromPreferred(fromPreferred, sites);
    expect(sold.allocationsRepository.createMany).toHaveBeenCalledTimes(1);
  });

  it('skips an item its site has blocked buying', async () => {
    await expect(setup({ itemBlocked: true }).service.createFromPreferred(fromPreferred, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing to Allocate' }),
    });
  });
});

describe('PurchasesAllocationsService.followDefaultOrderDate', () => {
  const stored = (overrides: Record<string, unknown>) => ({
    purchaseItemId: 'pi-1',
    supplierId: 'sup-1',
    uomId: 'uom-strip',
    uomQty: 10,
    primaryUomQty: 100,
    currencyCode: 'INR',
    unitPrice: 100n,
    contentUomId: null,
    contentUnitPrice: null,
    supplierQuotationItemId: null,
    isManualPrice: false,
    orderDate: '2026-12-01',
    releasedAt: null,
    ...overrides,
  });

  it('moves only the unreleased allocations that kept the old default, re-pricing the list-priced ones', async () => {
    const { service, item, allocationsRepository, resolvePriceForOrderLine } = setup({
      price: {
        unitPrice: 300n,
        contentUomId: null,
        contentUnitPrice: null,
        currencyCode: 'INR',
        schemeBuyQty: null,
        schemeFreeQty: null,
        scales: [],
      },
    });
    allocationsRepository.findByItemIds.mockResolvedValue([
      stored({ id: 'a-listed' }),
      stored({ id: 'a-manual', isManualPrice: true }),
      stored({ id: 'a-quoted', supplierQuotationItemId: 'sqi-1' }),
      stored({ id: 'a-own-date', orderDate: '2026-11-20' }),
    ]);
    const moved = await service.followDefaultOrderDate(
      purchase as never,
      [{ item: { ...item, defaultOrderDate: '2026-12-01' } as never, defaultOrderDate: '2026-12-05' }],
      sites,
    );
    expect(moved).toBe(3);
    expect(resolvePriceForOrderLine).toHaveBeenCalledTimes(1);
    expect(resolvePriceForOrderLine).toHaveBeenCalledWith(
      'si-1',
      { siteId: 'site-3', purchasingOrgId: 'po-org-1' },
      '2026-12-05',
    );
    expect(allocationsRepository.update).toHaveBeenCalledWith(
      'a-listed',
      expect.objectContaining({ orderDate: '2026-12-05', unitPrice: 300n }),
    );
    expect(allocationsRepository.update).toHaveBeenCalledWith('a-manual', { orderDate: '2026-12-05' });
    expect(allocationsRepository.update).toHaveBeenCalledWith('a-quoted', { orderDate: '2026-12-05' });
    expect(allocationsRepository.update).not.toHaveBeenCalledWith('a-own-date', expect.anything());
  });

  it('re-prices on today when the default is cleared, and leaves released allocations alone', async () => {
    const { service, item, allocationsRepository, resolvePriceForOrderLine } = setup();
    allocationsRepository.findByItemIds.mockResolvedValue([stored({ id: 'a-listed' })]);
    await service.followDefaultOrderDate(
      purchase as never,
      [{ item: { ...item, defaultOrderDate: '2026-12-01' } as never, defaultOrderDate: null }],
      sites,
    );
    expect(resolvePriceForOrderLine).toHaveBeenCalledWith('si-1', expect.anything(), '2026-12-15');
    expect(allocationsRepository.update).toHaveBeenCalledWith(
      'a-listed',
      expect.objectContaining({ orderDate: null, unitPrice: 250n }),
    );

    const released = setup();
    released.allocationsRepository.findByItemIds.mockResolvedValue([
      stored({ id: 'a-listed', releasedAt: new Date() }),
    ]);
    const moved = await released.service.followDefaultOrderDate(
      purchase as never,
      [
        {
          item: { ...released.item, defaultOrderDate: '2026-12-01' } as never,
          defaultOrderDate: '2026-12-05',
        },
      ],
      sites,
    );
    expect(moved).toBe(0);
    expect(released.allocationsRepository.update).not.toHaveBeenCalled();
  });
});

describe('PurchasesAllocationsService.findSupplyPrices', () => {
  const supply = { siteTaxContexts: [], workspace: { purchasingOrgId: 'po-org-1' } };
  const allocation = (overrides: object) => ({
    purchaseItemId: 'pi-1',
    inventoryItemId: 'item-1',
    supplyingSiteId: null,
    uomQty: 10,
    primaryUomQty: 100,
    currencyCode: 'INR',
    orderDate: null,
    releasedAt: null,
    ...overrides,
  });

  it('asks only for allocations to our own sites, each on its order day', async () => {
    const { service, item, findSupplyPrices } = setup();
    const prices = await service.findSupplyPrices(
      [
        allocation({ id: 'a-outside' }),
        allocation({ id: 'a-own', supplyingSiteId: 'site-wh', orderDate: '2026-12-10' }),
      ] as never,
      [{ ...item, siteId: 'site-3', defaultOrderDate: '2026-12-01' }] as never,
      sites,
      supply,
    );
    expect(prices).toEqual([null, { kind: 'NONE', reason: 'Priced on its order' }]);
    expect(findSupplyPrices).toHaveBeenCalledTimes(1);
    expect(findSupplyPrices).toHaveBeenCalledWith(
      [expect.objectContaining({ receivingSiteId: 'site-3', supplyingSiteId: 'site-wh', onDate: '2026-12-10' })],
      [],
      supply.workspace,
    );
  });

  it('asks nothing when no allocation is to one of our sites', async () => {
    const { service, item, findSupplyPrices } = setup();
    await expect(
      service.findSupplyPrices([allocation({ id: 'a-outside' })] as never, [item] as never, sites, supply),
    ).resolves.toEqual([null]);
    expect(findSupplyPrices).not.toHaveBeenCalled();
  });
});

describe('PurchasesAllocationsService.createFromQuotation', () => {
  const use = { id: 'pur-1', supplierQuotationId: 'q-1' };

  it("takes what the site's sourcing rules allow and names what they do not", async () => {
    const { service, allocationsRepository } = setup({ unsourced: ['item-2'] });
    const result = await service.createFromQuotation(use, sites);
    expect(allocationsRepository.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ purchaseItemId: 'pi-1', supplierId: 'sup-1' }),
    ]);
    expect(result.message).toContain("Skipped Paracetamol: not allowed by the site's sourcing rules.");
  });

  it('refuses a quotation the rules allow nothing of', async () => {
    const { service, allocationsRepository } = setup({ unsourced: ['item-1', 'item-2'] });
    await expect(service.createFromQuotation(use, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not Allowed at This Site' }),
    });
    expect(allocationsRepository.createMany).not.toHaveBeenCalled();
  });
});
