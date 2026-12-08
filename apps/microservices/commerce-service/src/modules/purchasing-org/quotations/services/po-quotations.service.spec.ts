import 'reflect-metadata';
import { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import type { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import type { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import type { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { PoQuotationsService } from './po-quotations.service';

beforeAll(() => Logger.overrideLogger(false));

const quotation = {
  id: 'q-1',
  supplierId: 'sup-1',
  purchasingOrganizationId: 'po-1',
  quotationNumber: 'MED-Q-11',
  currencyCode: 'INR',
  validFrom: '2026-12-10',
  validTo: null,
  postedAt: null,
};

const line = (inventoryItemId: string, inventoryItemName: string) => ({
  id: `line-${inventoryItemId}`,
  inventoryItemId,
  inventoryItemName,
  uomId: 'uom-strip',
  uomSymbol: 'strip',
  supplierItemCode: null,
  unitPrice: 2500n,
  mrpId: null,
  schemeBuyQty: null,
  schemeFreeQty: null,
});

function setup(options: { canAddSupplierItems: boolean; existingItemIds: string[] }) {
  const findOrCreateItemAtSite = jest.fn().mockResolvedValue('si-new');
  const postQuotationPrices = jest.fn().mockResolvedValue(2);
  const service = new PoQuotationsService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    {
      requireQuotation: jest.fn().mockResolvedValue(quotation),
      findItems: jest.fn().mockResolvedValue([line('item-1', 'Paracetamol 500'), line('item-2', 'Zincovit')]),
      post: jest.fn(),
    } as unknown as SupplierQuotationsDomainService,
    {
      findOrCreateItemAtSite,
      findByItemAndUnit: jest.fn((_supplierId: string, inventoryItemId: string) =>
        Promise.resolve(
          options.existingItemIds.includes(inventoryItemId) ? { id: `si-${inventoryItemId}` } : undefined,
        ),
      ),
    } as unknown as SupplierItemsDomainService,
    { postQuotationPrices } as unknown as SupplierItemPricesDomainService,
    {} as InventoryItemsDomainService,
    {} as InventoryItemMrpsDomainService,
    {
      quotationsAddSupplierItems: jest.fn().mockResolvedValue(options.canAddSupplierItems),
    } as unknown as PurchasingOrgSupplierSettingsDomainService,
  );
  return { service, findOrCreateItemAtSite, postQuotationPrices };
}

describe('PoQuotationsService.post', () => {
  it('adds the supplier items the supplier lacks while the organization lets the purchasing org add them', async () => {
    const { service, findOrCreateItemAtSite, postQuotationPrices } = setup({
      canAddSupplierItems: true,
      existingItemIds: ['item-1'],
    });
    await service.post('q-1', 'user-1');
    expect(findOrCreateItemAtSite).toHaveBeenCalledTimes(2);
    expect(postQuotationPrices).toHaveBeenCalledTimes(1);
  });

  it('refuses, naming the missing items, while the organization does not let it add supplier items', async () => {
    const { service, findOrCreateItemAtSite, postQuotationPrices } = setup({
      canAddSupplierItems: false,
      existingItemIds: ['item-1'],
    });
    await expect(service.post('q-1', 'user-1')).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Supplier Items Missing',
        detail: expect.stringContaining('Zincovit (strip)'),
      }),
    });
    expect(findOrCreateItemAtSite).not.toHaveBeenCalled();
    expect(postQuotationPrices).not.toHaveBeenCalled();
  });

  it('posts while not allowed to add supplier items when the supplier already has every item', async () => {
    const { service, postQuotationPrices } = setup({
      canAddSupplierItems: false,
      existingItemIds: ['item-1', 'item-2'],
    });
    await service.post('q-1', 'user-1');
    expect(postQuotationPrices).toHaveBeenCalledTimes(1);
  });
});

describe('PoQuotationsService.addItem MRP', () => {
  const itemMrp = { id: 'mrp-1', inventoryItemId: 'item-1', uomId: 'uom-strip', currencyCode: 'INR' };

  function mrpSetup(canAddItemMrps: boolean, canAddSupplierItems = true) {
    const addItem = jest.fn();
    const findOrRecord = jest.fn().mockResolvedValue({ id: 'mrp-new' });
    const service = new PoQuotationsService(
      { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
      {
        requireQuotation: jest.fn().mockResolvedValue(quotation),
        addItem,
      } as unknown as SupplierQuotationsDomainService,
      {} as SupplierItemsDomainService,
      {} as SupplierItemPricesDomainService,
      {
        findAllowedUomIds: jest.fn().mockResolvedValue({ allowedUomIds: ['uom-strip'] }),
      } as unknown as InventoryItemsDomainService,
      {
        repository: { findById: jest.fn((id: string) => Promise.resolve(id === itemMrp.id ? itemMrp : undefined)) },
        assertOfItem: InventoryItemMrpsDomainService.prototype.assertOfItem,
        findOrRecord,
      } as unknown as InventoryItemMrpsDomainService,
      {
        quotationsAddMrps: jest.fn().mockResolvedValue(canAddItemMrps),
        quotationsAddSupplierItems: jest.fn().mockResolvedValue(canAddSupplierItems),
      } as unknown as PurchasingOrgSupplierSettingsDomainService,
    );
    return { service, addItem, findOrRecord };
  }

  const lineFields = {
    quotationId: 'q-1',
    inventoryItemId: 'item-1',
    uomId: 'uom-strip',
    unitPrice: { currency: 'INR' as const, value: '25.00' },
  };

  it("takes one of the item's MRPs picked for the line's unit", async () => {
    const { service, addItem } = mrpSetup(false);
    await service.addItem({ ...lineFields, mrpId: 'mrp-1' });
    expect(addItem).toHaveBeenCalledWith(quotation, expect.anything(), expect.anything(), 'INR', 'mrp-1');
  });

  it("refuses an MRP that is not one of the item's for the unit", async () => {
    const { service, addItem } = mrpSetup(true);
    await expect(service.addItem({ ...lineFields, mrpId: 'mrp-other' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Invalid MRP' }),
    });
    expect(addItem).not.toHaveBeenCalled();
  });

  it('records a quoted MRP while the organization lets the purchasing org add MRPs', async () => {
    const { service, addItem, findOrRecord } = mrpSetup(true);
    await service.addItem({ ...lineFields, mrp: { currency: 'INR' as const, value: '35.72' } });
    expect(findOrRecord).toHaveBeenCalledWith('item-1', 'uom-strip', 'INR', 3572n);
    expect(addItem).toHaveBeenCalledWith(quotation, expect.anything(), expect.anything(), 'INR', 'mrp-new');
  });

  it('refuses a quoted MRP amount while the organization does not let it add MRPs', async () => {
    const { service, findOrRecord } = mrpSetup(false);
    await expect(
      service.addItem({ ...lineFields, mrp: { currency: 'INR' as const, value: '35.72' } }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'MRP Entry Not Allowed' }),
    });
    expect(findOrRecord).not.toHaveBeenCalled();
  });

  it('refuses a supplier code while the organization does not let the purchasing org add supplier items', async () => {
    const { service, addItem } = mrpSetup(true, false);
    await expect(service.addItem({ ...lineFields, supplierItemCode: 'SBD-PCM-500' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Code Not Allowed' }),
    });
    expect(addItem).not.toHaveBeenCalled();
  });

  it('adds a line without a code while the purchasing org may not add supplier items', async () => {
    const { service, addItem } = mrpSetup(true, false);
    await service.addItem(lineFields);
    expect(addItem).toHaveBeenCalledTimes(1);
  });
});
