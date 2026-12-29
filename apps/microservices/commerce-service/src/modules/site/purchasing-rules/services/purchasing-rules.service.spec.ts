import type { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import 'reflect-metadata';
import type { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { SitePurchasingSettingsDto } from '@domain/site-purchasing-settings/dto/entity/site-purchasing-settings.dto';
import type { SitePurchasingSettingsDomainService } from '@domain/site-purchasing-settings/services/site-purchasing-settings.service';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Logger } from '@nestjs/common';
import { type OrderedLine, PurchasingRulesService } from './purchasing-rules.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(
  options: {
    sourcingRulesRequired?: boolean;
    updateSupplierItemsFromOrders?: boolean;
    flaggedItemIds?: string[];
    sourcing?: Record<string, string>;
    unallocatedItems?: { inventoryItemId: string; siteId: string }[];
    canAddSupplierItems?: boolean;
    existingSupplierItemIds?: string[];
  } = {},
) {
  const settings = Object.assign(SitePurchasingSettingsDto.defaults('site-1'), {
    sourcingRulesRequired: options.sourcingRulesRequired ?? false,
    updateSupplierItemsFromOrders: options.updateSupplierItemsFromOrders ?? false,
  });
  const findOrCreateItem = jest.fn().mockResolvedValue('si-1');
  const findSourcing = jest.fn((_supplierId: string, _siteId: string, lines: { inventoryItemId: string }[]) =>
    Promise.resolve(lines.map((line) => options.sourcing?.[line.inventoryItemId] ?? 'NOT_LISTED')),
  );
  const recordLastOrder = jest.fn();
  const service = new PurchasingRulesService(
    { findForSite: jest.fn().mockResolvedValue(settings) } as unknown as SitePurchasingSettingsDomainService,
    {
      findSourcingRulesRequiredIds: jest.fn().mockResolvedValue(options.flaggedItemIds ?? []),
    } as unknown as InventoryItemSitesDomainRepository,
    {
      findOrCreateItem,
      findSourcing,
      findByItemAndUnit: jest.fn((_supplierId: string, inventoryItemId: string) =>
        Promise.resolve(
          options.existingSupplierItemIds?.includes(inventoryItemId) ? { id: `si-${inventoryItemId}` } : undefined,
        ),
      ),
    } as unknown as SupplierItemsDomainService,
    { recordLastOrder } as unknown as SupplierItemPricesDomainService,
    {
      findUnallocatedItems: jest.fn().mockResolvedValue(options.unallocatedItems ?? []),
    } as unknown as PurchaseItemsDomainService,
    {
      purchaseOrdersAddSupplierItems: jest.fn().mockResolvedValue(options.canAddSupplierItems ?? true),
    } as unknown as PurchasingOrgSupplierSettingsDomainService,
  );
  return { service, findOrCreateItem, findSourcing, recordLastOrder };
}

const order = {
  siteId: 'site-1',
  supplierId: 'sup-1',
  poNumber: 'PO-202611-0001',
  orderDate: '2026-11-17',
  purchasingOrgId: 'po-1',
};

const line = (overrides: Partial<OrderedLine> = {}): OrderedLine => ({
  id: 'po-line-1',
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
    const { service } = setup({ sourcingRulesRequired: true });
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
  it('keeps set-up suppliers when asked, and only those with a sourcing rule when the item falls under the rules', async () => {
    expect(
      await setup().service.findSupplierPicker('site-1', {
        inventoryItemId: 'item-1',
        onlySupplying: true,
      }),
    ).toEqual({ itemIds: ['item-1'], onlySupplying: true, onlySourced: false });
    expect(
      await setup({ flaggedItemIds: ['item-1'] }).service.findSupplierPicker('site-1', {
        inventoryItemId: 'item-1',
      }),
    ).toEqual({ itemIds: ['item-1'], onlySupplying: false, onlySourced: true });
  });
});

describe('PurchasingRulesService.findItemsToQuote', () => {
  it("splits each site's items still to allocate by whether its rules ask for a sourcing rule", async () => {
    const { service } = setup({
      flaggedItemIds: ['item-1'],
      unallocatedItems: [
        { inventoryItemId: 'item-1', siteId: 'site-1' },
        { inventoryItemId: 'item-2', siteId: 'site-1' },
        { inventoryItemId: 'item-2', siteId: 'site-2' },
      ],
    });
    expect(await service.findItemsToQuote('pur-1')).toEqual([
      { siteId: 'site-1', ruledItemIds: ['item-1'], openItemIds: ['item-2'] },
      { siteId: 'site-2', ruledItemIds: [], openItemIds: ['item-2'] },
    ]);
  });

  it('returns nothing once every item is allocated', async () => {
    expect(await setup().service.findItemsToQuote('pur-1')).toEqual([]);
  });
});

describe('PurchasingRulesService.findUnsourcedItemIds', () => {
  const sourcing = { 'item-1': 'HAS_SOURCING_RULE', 'item-2': 'NOT_LISTED', 'item-3': 'BLOCKED' };

  it('returns the blocked items, and the items without a sourcing rule while the rules require it', async () => {
    const items = ['item-1', 'item-2', 'item-3'].map((inventoryItemId) => ({ inventoryItemId, onDate: '2027-01-15' }));
    expect(
      await setup({ sourcingRulesRequired: true, sourcing }).service.findUnsourcedItemIds('sup-1', 'site-1', items),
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

  it('lets an item without a sourcing rule through while the rules do not require sourcing rules for it', async () => {
    const { service, findSourcing } = setup({
      flaggedItemIds: ['item-2'],
      sourcing: { 'item-2': 'HAS_SOURCING_RULE' },
    });
    await expect(service.assertSourced('sup-1', 'site-1', lines, 'supplierId')).resolves.toBeUndefined();
    expect(findSourcing).toHaveBeenCalledWith('sup-1', 'site-1', lines);
  });

  it('refuses an item that requires sourcing rules when the supplier has no sourcing rule for it', async () => {
    const { service } = setup({ flaggedItemIds: ['item-2'] });
    await expect(service.assertSourced('sup-1', 'site-1', lines, 'supplierId')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'No Sourcing Rule' }),
    });
  });

  it('refuses a supplier whose sourcing rule is blocked for an item, whatever the rules', async () => {
    const { service } = setup({ sourcing: { 'item-1': 'BLOCKED' } });
    await expect(service.assertSourced('sup-1', 'site-1', lines, 'supplierId')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Blocked' }),
    });
  });
});

describe('PurchasingRulesService.recordSentOrder', () => {
  it('records nothing while the site does not update supplier items from its orders', async () => {
    const { service, findOrCreateItem, recordLastOrder } = setup();
    await service.recordSentOrder(order, [line()]);
    expect(findOrCreateItem).not.toHaveBeenCalled();
    expect(recordLastOrder).not.toHaveBeenCalled();
  });

  it("sets up each item and unit once with the order's lead time and names the line as the last ordered", async () => {
    const { service, findOrCreateItem, recordLastOrder } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder(order, [line(), line({ id: 'po-line-2', expectedDeliveryDate: '2026-12-01' })]);
    expect(findOrCreateItem).toHaveBeenCalledTimes(1);
    expect(findOrCreateItem).toHaveBeenCalledWith({
      supplierId: 'sup-1',
      inventoryItemId: 'item-1',
      uomId: 'uom-strip',
      supplierItemCode: null,
      defaultLeadTimeDays: 4,
    });
    // The order writes no price: only which line the site last ordered the supplier item on
    expect(recordLastOrder).toHaveBeenCalledTimes(1);
    expect(recordLastOrder).toHaveBeenCalledWith({
      supplierItemId: 'si-1',
      purchasingOrganizationId: 'po-1',
      siteId: 'site-1',
      mrpId: 'mrp-50',
      purchaseOrderItemId: 'po-line-1',
    });
  });

  it('learns no lead time from a line due on the order date', async () => {
    const { service, findOrCreateItem } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder(order, [line({ expectedDeliveryDate: order.orderDate })]);
    expect(findOrCreateItem).toHaveBeenCalledWith(expect.objectContaining({ defaultLeadTimeDays: null }));
  });

  it('names the last order at no MRP for a line the supplier quoted in another currency', async () => {
    const { service, recordLastOrder } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder(order, [line({ sourceUnitPrice: 3400n, sourceCurrencyCode: 'USD' })]);
    expect(recordLastOrder).toHaveBeenCalledWith(expect.objectContaining({ mrpId: null }));
  });

  it('sets the items up but names no last order for an order sent outside its purchasing organization', async () => {
    const { service, findOrCreateItem, recordLastOrder } = setup({ updateSupplierItemsFromOrders: true });
    await service.recordSentOrder({ ...order, purchasingOrgId: undefined }, [line()]);
    expect(findOrCreateItem).toHaveBeenCalledTimes(1);
    expect(recordLastOrder).not.toHaveBeenCalled();
  });

  it('skips the items the supplier has none for when the organization does not let the purchasing org add them', async () => {
    const { service, findOrCreateItem, recordLastOrder } = setup({
      updateSupplierItemsFromOrders: true,
      canAddSupplierItems: false,
      existingSupplierItemIds: ['item-2'],
    });
    await service.recordSentOrder(order, [line(), line({ inventoryItemId: 'item-2' })]);
    expect(findOrCreateItem).toHaveBeenCalledTimes(1);
    expect(findOrCreateItem).toHaveBeenCalledWith(expect.objectContaining({ inventoryItemId: 'item-2' }));
    expect(recordLastOrder).toHaveBeenCalledTimes(1);
  });
});
