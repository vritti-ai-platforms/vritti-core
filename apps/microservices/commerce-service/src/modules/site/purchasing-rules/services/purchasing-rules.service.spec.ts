import 'reflect-metadata';
import type { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { SitePurchasingSettingsDto } from '@domain/site-purchasing-settings/dto/entity/site-purchasing-settings.dto';
import type { SitePurchasingSettingsDomainService } from '@domain/site-purchasing-settings/services/site-purchasing-settings.service';
import type { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Logger } from '@nestjs/common';
import { type OrderedLine, PurchasingRulesService } from './purchasing-rules.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(
  options: {
    supplierItemsRequired?: boolean;
    updateSupplierItemsFromOrders?: boolean;
    flaggedItemIds?: string[];
    sourcing?: Record<string, string>;
    unallocatedItemIds?: string[];
    canAddSupplierItems?: boolean;
    existingSupplierItemIds?: string[];
  } = {},
) {
  const settings = Object.assign(SitePurchasingSettingsDto.defaults('site-1'), {
    supplierItemsRequired: options.supplierItemsRequired ?? false,
    updateSupplierItemsFromOrders: options.updateSupplierItemsFromOrders ?? false,
  });
  const findOrCreateItemAtSite = jest.fn().mockResolvedValue('si-1');
  const findSourcing = jest.fn((_supplierId: string, _siteId: string, lines: { inventoryItemId: string }[]) =>
    Promise.resolve(lines.map((line) => options.sourcing?.[line.inventoryItemId] ?? 'NOT_LISTED')),
  );
  const recordOrderPrice = jest.fn().mockResolvedValue(true);
  const service = new PurchasingRulesService(
    { findForSite: jest.fn().mockResolvedValue(settings) } as unknown as SitePurchasingSettingsDomainService,
    {
      findSupplierItemsRequiredIds: jest.fn().mockResolvedValue(options.flaggedItemIds ?? []),
    } as unknown as InventoryItemSitesDomainRepository,
    {
      findOrCreateItemAtSite,
      findSourcing,
      findByItemAndUnit: jest.fn((_supplierId: string, inventoryItemId: string) =>
        Promise.resolve(
          options.existingSupplierItemIds?.includes(inventoryItemId) ? { id: `si-${inventoryItemId}` } : undefined,
        ),
      ),
    } as unknown as SupplierItemsDomainService,
    { recordOrderPrice } as unknown as SupplierItemPricesDomainService,
    {
      findUnallocatedItemIds: jest.fn().mockResolvedValue(options.unallocatedItemIds ?? []),
    } as unknown as PurchaseItemsDomainService,
    {
      purchaseOrdersAddSupplierItems: jest.fn().mockResolvedValue(options.canAddSupplierItems ?? true),
    } as unknown as PurchasingOrgSupplierSettingsDomainService,
  );
  return { service, findOrCreateItemAtSite, findSourcing, recordOrderPrice };
}

const order = {
  siteId: 'site-1',
  supplierId: 'sup-1',
  poNumber: 'PO-202611-0001',
  orderDate: '2026-11-17',
  purchasingOrgId: 'po-1',
};

const line = (overrides: Partial<OrderedLine> = {}): OrderedLine => ({
  inventoryItemId: 'item-1',
  uomId: 'uom-strip',
  mrpId: 'mrp-50',
  expectedDeliveryDate: '2026-11-21',
  unitPrice: 2850n,
  currencyCode: 'INR',
  sourceUnitPrice: null,
  sourceCurrencyCode: null,
  schemeBuyQty: 10,
  schemeFreeQty: 1,
  ...overrides,
});

describe('PurchasingRulesService.findRequiredItemIds', () => {
  it('requires none while the site rule is off and no item is flagged', async () => {
    const { service } = setup();
    expect(await service.findRequiredItemIds('site-1', ['item-1', 'item-2'])).toEqual(new Set());
  });

  it('requires every item while the site rule is on', async () => {
    const { service } = setup({ supplierItemsRequired: true });
    expect(await service.findRequiredItemIds('site-1', ['item-1', 'item-2', 'item-1'])).toEqual(
      new Set(['item-1', 'item-2']),
    );
  });

  it('requires only the flagged items while the site rule is off', async () => {
    const { service } = setup({ flaggedItemIds: ['item-2'] });
    expect(await service.findRequiredItemIds('site-1', ['item-1', 'item-2'])).toEqual(new Set(['item-2']));
  });
});

describe('PurchasingRulesService.findSupplierPicker', () => {
  it('narrows nothing without items', async () => {
    const { service } = setup({ supplierItemsRequired: true });
    expect(await service.findSupplierPicker('site-1', {})).toEqual({
      itemIds: [],
      onlySupplying: false,
      onlySourced: false,
    });
  });

  it('keeps set-up suppliers when asked, and only source-listed ones when every item falls under the rules', async () => {
    expect(
      await setup().service.findSupplierPicker('site-1', {
        supplyingInventoryItemIds: ['item-1'],
        onlySupplying: true,
      }),
    ).toEqual({ itemIds: ['item-1'], onlySupplying: true, onlySourced: false });
    expect(
      await setup({ flaggedItemIds: ['item-1'] }).service.findSupplierPicker('site-1', {
        supplyingInventoryItemIds: ['item-1'],
      }),
    ).toEqual({ itemIds: ['item-1'], onlySupplying: false, onlySourced: true });
  });

  it("keeps every supplier when a purchase's items still to allocate are not all under the rules", async () => {
    const { service } = setup({ flaggedItemIds: ['item-1'], unallocatedItemIds: ['item-1', 'item-2'] });
    expect(await service.findSupplierPicker('site-1', { forPurchaseId: 'pur-1' })).toEqual({
      itemIds: ['item-1', 'item-2'],
      onlySupplying: false,
      onlySourced: false,
    });
  });
});

describe('PurchasingRulesService.findUnsourcedItemIds', () => {
  const sourcing = { 'item-1': 'ON_SOURCE_LIST', 'item-2': 'NOT_LISTED', 'item-3': 'BLOCKED' };

  it('returns the blocked items, and the items off the source list while the rules require it', async () => {
    const items = ['item-1', 'item-2', 'item-3'];
    expect(
      await setup({ supplierItemsRequired: true, sourcing }).service.findUnsourcedItemIds('sup-1', 'site-1', items),
    ).toEqual(new Set(['item-2', 'item-3']));
    expect(await setup({ sourcing }).service.findUnsourcedItemIds('sup-1', 'site-1', items)).toEqual(
      new Set(['item-3']),
    );
  });
});

describe('PurchasingRulesService.assertSourced', () => {
  const lines = [
    { inventoryItemId: 'item-1', uomId: 'uom-strip' },
    { inventoryItemId: 'item-2', uomId: 'uom-box' },
  ];

  it('lets an item off the source list through while the rules do not require the list for it', async () => {
    const { service, findSourcing } = setup({ flaggedItemIds: ['item-2'], sourcing: { 'item-2': 'ON_SOURCE_LIST' } });
    await expect(service.assertSourced('sup-1', 'site-1', lines, 'supplierId')).resolves.toBeUndefined();
    expect(findSourcing).toHaveBeenCalledWith('sup-1', 'site-1', lines);
  });

  it('refuses an item the rules require the source list for when the supplier is not on it', async () => {
    const { service } = setup({ flaggedItemIds: ['item-2'] });
    await expect(service.assertSourced('sup-1', 'site-1', lines, 'supplierId')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Not On Source List' }),
    });
  });

  it('refuses a supplier the source list blocks for an item, whatever the rules', async () => {
    const { service } = setup({ sourcing: { 'item-1': 'BLOCKED' } });
    await expect(service.assertSourced('sup-1', 'site-1', lines, 'supplierId')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Blocked' }),
    });
  });
});

describe('PurchasingRulesService.recordSentOrder', () => {
  it('records nothing while the site does not update supplier items from its orders', async () => {
    const { service, findOrCreateItemAtSite, recordOrderPrice } = setup();
    await service.recordSentOrder(order, [line()]);
    expect(findOrCreateItemAtSite).not.toHaveBeenCalled();
    expect(recordOrderPrice).not.toHaveBeenCalled();
  });

  it("sets up each item and unit once with the order's lead time and records what it paid", async () => {
    const { service, findOrCreateItemAtSite, recordOrderPrice } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder(order, [line(), line({ expectedDeliveryDate: '2026-12-01' })]);
    expect(findOrCreateItemAtSite).toHaveBeenCalledTimes(1);
    expect(findOrCreateItemAtSite).toHaveBeenCalledWith(
      {
        supplierId: 'sup-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-strip',
        supplierItemCode: null,
        defaultLeadTimeDays: 4,
      },
      'site-1',
    );
    expect(recordOrderPrice).toHaveBeenCalledWith(
      'si-1',
      { purchasingOrgId: 'po-1', siteId: 'site-1' },
      {
        unitPrice: 2850n,
        currencyCode: 'INR',
        schemeBuyQty: 10,
        schemeFreeQty: 1,
        mrpId: 'mrp-50',
        orderDate: '2026-11-17',
        poNumber: 'PO-202611-0001',
      },
    );
  });

  it('records the price in the currency the supplier quoted when the order converted it', async () => {
    const { service, recordOrderPrice } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder(order, [line({ sourceUnitPrice: 3400n, sourceCurrencyCode: 'USD' })]);
    expect(recordOrderPrice).toHaveBeenCalledWith(
      'si-1',
      { purchasingOrgId: 'po-1', siteId: 'site-1' },
      expect.objectContaining({ unitPrice: 3400n, currencyCode: 'USD', mrpId: undefined }),
    );
  });

  it('sets the items up but records no price for an order sent outside its purchasing organization', async () => {
    const { service, findOrCreateItemAtSite, recordOrderPrice } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder({ ...order, purchasingOrgId: undefined }, [line()]);
    expect(findOrCreateItemAtSite).toHaveBeenCalledTimes(1);
    expect(recordOrderPrice).not.toHaveBeenCalled();
  });

  it('skips the items the supplier has none for when the organization does not let the purchasing org add them', async () => {
    const { service, findOrCreateItemAtSite, recordOrderPrice } = setup({
      updateSupplierItemsFromOrders: true,
      canAddSupplierItems: false,
      existingSupplierItemIds: ['item-2'],
    });
    await service.recordSentOrder(order, [line(), line({ inventoryItemId: 'item-2' })]);
    expect(findOrCreateItemAtSite).toHaveBeenCalledTimes(1);
    expect(findOrCreateItemAtSite).toHaveBeenCalledWith(
      expect.objectContaining({ inventoryItemId: 'item-2' }),
      'site-1',
    );
    expect(recordOrderPrice).toHaveBeenCalledTimes(1);
  });
});
