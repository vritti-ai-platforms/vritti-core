import 'reflect-metadata';
import type { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import type { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import type { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import type {
  QuotationPriceLine,
  SupplierItemPricesDomainService,
} from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { SupplierQuotationPostingChangeKindValues } from '@/db/schema';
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

const line = (inventoryItemId: string, inventoryItemName: string, overrides: Record<string, unknown> = {}) => ({
  id: `line-${inventoryItemId}`,
  inventoryItemId,
  inventoryItemName,
  uomId: 'uom-strip',
  uomSymbol: 'strip',
  supplierItemCode: null,
  unitPrice: 2500n,
  contentUomId: null,
  contentUnitPrice: null,
  contentUomSymbol: null,
  currencyCode: 'INR',
  mrp: null,
  matchingMrpId: null,
  schemeBuyQty: null,
  schemeFreeQty: null,
  scales: [],
  ...overrides,
});

type Rules = { canAddSupplierItems?: boolean; canAddMrps?: boolean };

function settings({ canAddSupplierItems = true, canAddMrps = true }: Rules) {
  return {
    quotationsAddSupplierItems: jest.fn().mockResolvedValue(canAddSupplierItems),
    quotationsAddMrps: jest.fn().mockResolvedValue(canAddMrps),
    findForPurchasingOrg: jest
      .fn()
      .mockResolvedValue({ quotationsAddSupplierItems: canAddSupplierItems, quotationsAddMrps: canAddMrps }),
  } as unknown as PurchasingOrgSupplierSettingsDomainService;
}

const transaction = {
  runInTransaction: jest.fn((run: () => Promise<unknown>) => run()),
} as unknown as PrimaryDatabaseService;

describe('PoQuotationsService.post', () => {
  function setup(
    rules: Rules & {
      existingItemIds?: string[];
      recordedMrps?: bigint[];
      unitGoneFor?: string[];
      sameDayPrices?: { supplierItemId: string; siteId: string | null; mrpId: string | null }[];
    },
  ) {
    const existingItemIds = rules.existingItemIds ?? [];
    const recordedMrps = rules.recordedMrps ?? [];
    const post = jest.fn();
    const postQuotationPrices = jest.fn(
      (_quotationId: string, scope: { siteId: string | null }, priced: QuotationPriceLine[]) =>
        Promise.resolve(
          priced.map((price) => ({
            supplierItemId: price.supplierItemId,
            siteId: scope.siteId,
            mrpId: price.mrpId,
            unitPrice: price.unitPrice,
            currencyCode: price.currencyCode,
            replaced: price.mrpId ? null : { unitPrice: 1500n, currencyCode: 'INR' },
          })),
        ),
    );
    const applyQuotedItem = jest.fn((item: { inventoryItemId: string; supplierItemCode: string | null }) =>
      Promise.resolve(
        existingItemIds.includes(item.inventoryItemId)
          ? {
              supplierItemId: `si-${item.inventoryItemId}`,
              created: false,
              replacedCode: item.supplierItemCode ? { previous: 'OLD', replacing: item.supplierItemCode } : null,
            }
          : { supplierItemId: `si-new-${item.inventoryItemId}`, created: true, replacedCode: null },
      ),
    );
    const findOrRecordQuoted = jest.fn((_line: unknown, _currency: string, amount: bigint) =>
      Promise.resolve({ mrpId: `mrp-${amount}`, recorded: !recordedMrps.includes(amount) }),
    );
    const items = [
      line('item-1', 'Paracetamol 500', { supplierItemCode: 'SBD-PCM-500' }),
      line('item-2', 'Zincovit', {
        mrp: 3572n,
        matchingMrpId: recordedMrps.includes(3572n) ? 'mrp-3572' : null,
      }),
    ];
    const findAllowedUomIdsForItems = jest.fn((itemIds: string[]) =>
      Promise.resolve(
        new Map(itemIds.map((itemId) => [itemId, (rules.unitGoneFor ?? []).includes(itemId) ? [] : ['uom-strip']])),
      ),
    );
    const service = new PoQuotationsService(
      transaction,
      {
        requireQuotation: jest.fn().mockResolvedValue(quotation),
        findItems: jest.fn().mockResolvedValue(items),
        post,
      } as unknown as SupplierQuotationsDomainService,
      {
        applyQuotedItem,
        findByItemAndUnit: jest.fn((_supplierId: string, inventoryItemId: string) =>
          Promise.resolve(existingItemIds.includes(inventoryItemId) ? { id: `si-${inventoryItemId}` } : undefined),
        ),
      } as unknown as SupplierItemsDomainService,
      {
        postQuotationPrices,
        findPricesStartingOn: jest.fn().mockResolvedValue(rules.sameDayPrices ?? []),
      } as unknown as SupplierItemPricesDomainService,
      { findAllowedUomIdsForItems } as unknown as InventoryItemsDomainService,
      {
        findOrRecordQuoted,
        hasAmount: jest.fn((_line: unknown, _currency: string, amount: bigint) =>
          Promise.resolve(recordedMrps.includes(amount)),
        ),
      } as unknown as InventoryItemMrpsDomainService,
      settings(rules),
      {
        assertQuantitiesFit: jest.fn(),
        priceAtUsualContent: jest.fn((_itemId, _uomId, entered) => Promise.resolve({ ...entered, contentPrice: null })),
      } as unknown as UomConversionsDomainService,
    );
    return { service, post, postQuotationPrices, applyQuotedItem, findOrRecordQuoted };
  }

  const workspace = { purchasingOrgId: quotation.purchasingOrganizationId, siteIds: ['site-a', 'site-b', 'site-c'] };

  it('posts every price once for every site when no site is chosen', async () => {
    const { service, postQuotationPrices } = setup({ existingItemIds: ['item-1', 'item-2'] });
    const result = await service.post('q-1', 'user-1', [], workspace);
    expect(postQuotationPrices).toHaveBeenCalledTimes(1);
    expect(postQuotationPrices.mock.calls[0][1]).toEqual({
      purchasingOrgId: quotation.purchasingOrganizationId,
      siteId: null,
    });
    expect(result.message).toBe('Posted 2 prices to the purchasing organization.');
  });

  it('posts the prices for each chosen site', async () => {
    const { service, postQuotationPrices } = setup({ existingItemIds: ['item-1', 'item-2'] });
    const result = await service.post('q-1', 'user-1', ['site-a', 'site-c'], workspace);
    expect(postQuotationPrices.mock.calls.map((call) => call[1].siteId)).toEqual(['site-a', 'site-c']);
    expect(result.message).toBe('Posted 4 prices to 2 sites.');
  });

  it('refuses a site outside the purchasing organization', async () => {
    const { service, postQuotationPrices } = setup({ existingItemIds: ['item-1', 'item-2'] });
    await expect(service.post('q-1', 'user-1', ['site-x'], workspace)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Site Not In Purchasing Organization' }),
    });
    expect(postQuotationPrices).not.toHaveBeenCalled();
  });

  it('records the supplier items, codes and MRPs its posting created or changed, and prices at the MRP', async () => {
    const { service, post, postQuotationPrices } = setup({ existingItemIds: ['item-1'] });
    await service.post('q-1', 'user-1', [], workspace);
    expect(post).toHaveBeenCalledWith(quotation, 'user-1', [
      {
        kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET,
        supplierItemId: 'si-item-1',
        previousSupplierItemCode: 'OLD',
        supplierItemCode: 'SBD-PCM-500',
      },
      {
        kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CREATED,
        supplierItemId: 'si-new-item-2',
        supplierItemCode: null,
      },
      { kind: SupplierQuotationPostingChangeKindValues.MRP_CREATED, mrpId: 'mrp-3572' },
      expect.objectContaining({ kind: SupplierQuotationPostingChangeKindValues.PRICE_SET }),
      expect.objectContaining({ kind: SupplierQuotationPostingChangeKindValues.PRICE_SET }),
    ]);
    expect(postQuotationPrices.mock.calls[0][2]).toEqual([
      expect.objectContaining({ supplierItemId: 'si-item-1', mrpId: null }),
      expect.objectContaining({ supplierItemId: 'si-new-item-2', mrpId: 'mrp-3572' }),
    ]);
  });

  it('notes no MRP when the item already had the quoted one', async () => {
    const { service, post } = setup({ existingItemIds: ['item-1', 'item-2'], recordedMrps: [3572n] });
    await service.post('q-1', 'user-1', [], workspace);
    expect(post.mock.calls[0][2]).toEqual([
      expect.objectContaining({ kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET }),
      expect.objectContaining({ kind: SupplierQuotationPostingChangeKindValues.PRICE_SET }),
      expect.objectContaining({ kind: SupplierQuotationPostingChangeKindValues.PRICE_SET }),
    ]);
  });

  it('logs every price it wrote at each site with a copy of the price it replaced', async () => {
    const { service, post } = setup({ existingItemIds: ['item-1', 'item-2'], recordedMrps: [3572n] });
    await service.post('q-1', 'user-1', ['site-a'], workspace);
    const prices = post.mock.calls[0][2].filter(
      (change: { kind: string }) => change.kind === SupplierQuotationPostingChangeKindValues.PRICE_SET,
    );
    expect(prices).toEqual([
      {
        kind: SupplierQuotationPostingChangeKindValues.PRICE_SET,
        supplierItemId: 'si-item-1',
        siteId: 'site-a',
        mrpId: null,
        previousUnitPrice: 1500n,
        previousCurrencyCode: 'INR',
        unitPrice: expect.any(BigInt),
        currencyCode: 'INR',
      },
      expect.objectContaining({
        supplierItemId: 'si-item-2',
        siteId: 'site-a',
        mrpId: 'mrp-3572',
        previousUnitPrice: null,
        previousCurrencyCode: null,
      }),
    ]);
  });

  it('refuses, naming the missing items, while the organization does not let it add supplier items', async () => {
    const { service, applyQuotedItem, postQuotationPrices } = setup({
      canAddSupplierItems: false,
      existingItemIds: ['item-1'],
    });
    await expect(service.post('q-1', 'user-1', [], workspace)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: "Lines Can't Be Posted",
        detail: 'Zincovit (strip): The supplier has no item in strip, and only your organization can add one.',
      }),
    });
    expect(applyQuotedItem).not.toHaveBeenCalled();
    expect(postQuotationPrices).not.toHaveBeenCalled();
  });

  it('refuses, naming them, quoted MRPs the items lack while the organization does not let it record MRPs', async () => {
    const { service, findOrRecordQuoted } = setup({ canAddMrps: false, existingItemIds: ['item-1', 'item-2'] });
    await expect(service.post('q-1', 'user-1', [], workspace)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: "Lines Can't Be Posted",
        detail: expect.stringContaining('Zincovit (strip): MRP INR 35.72'),
      }),
    });
    expect(findOrRecordQuoted).not.toHaveBeenCalled();
  });

  it('refuses a line whose unit the item no longer uses', async () => {
    const { service, postQuotationPrices } = setup({ existingItemIds: ['item-1', 'item-2'], unitGoneFor: ['item-1'] });
    await expect(service.post('q-1', 'user-1', [], workspace)).rejects.toMatchObject({
      response: expect.objectContaining({ detail: 'Paracetamol 500 (strip): strip is no longer a unit of this item.' }),
    });
    expect(postQuotationPrices).not.toHaveBeenCalled();
  });

  it('refuses posting to every site over a price for every site starting the same day, but posts to a site', async () => {
    const sameDayPrices = [{ supplierItemId: 'si-item-1', siteId: null, mrpId: null }];
    const { service, postQuotationPrices } = setup({ existingItemIds: ['item-1', 'item-2'], sameDayPrices });
    await expect(service.post('q-1', 'user-1', [], workspace)).rejects.toMatchObject({
      response: expect.objectContaining({
        detail: 'Paracetamol 500 (strip): A price for every site already starts 10 Dec 2026.',
      }),
    });
    await service.post('q-1', 'user-1', ['site-a'], workspace);
    expect(postQuotationPrices).toHaveBeenCalledTimes(1);
  });

  it("refuses posting to a site already priced from the same day, and posts to the site's neighbours", async () => {
    const sameDayPrices = [{ supplierItemId: 'si-item-1', siteId: 'site-a', mrpId: null }];
    const { service, postQuotationPrices } = setup({ existingItemIds: ['item-1', 'item-2'], sameDayPrices });
    await expect(service.post('q-1', 'user-1', ['site-a'], workspace)).rejects.toMatchObject({
      response: expect.objectContaining({
        detail: 'Paracetamol 500 (strip): A price already starts 10 Dec 2026 at 1 site.',
      }),
    });
    await service.post('q-1', 'user-1', ['site-b'], workspace);
    expect(postQuotationPrices.mock.calls[0][1]).toEqual({ purchasingOrgId: 'po-1', siteId: 'site-b' });
  });

  it('offers every site and each site apart from those already priced from the same day', async () => {
    const sameDayPrices = [
      { supplierItemId: 'si-item-1', siteId: 'site-a', mrpId: null },
      { supplierItemId: 'si-item-1', siteId: null, mrpId: null },
    ];
    const { service } = setup({ existingItemIds: ['item-1', 'item-2'], sameDayPrices });
    const options = await service.findPostingOptions('q-1', workspace);
    expect(options.everySite).toEqual({
      canPost: false,
      problems: [
        expect.objectContaining({ code: 'PRICE_STARTS_SAME_DAY_EVERY_SITE', inventoryItemName: 'Paracetamol 500' }),
      ],
    });
    expect(options.sites.map((site) => [site.siteId, site.canPost])).toEqual([
      ['site-a', false],
      ['site-b', true],
      ['site-c', true],
    ]);
  });

  it('offers nowhere while a line has a problem that stops any posting', async () => {
    const { service } = setup({ existingItemIds: ['item-1', 'item-2'], unitGoneFor: ['item-2'] });
    const options = await service.findPostingOptions('q-1', workspace);
    expect(options.everySite.canPost).toBe(false);
    expect(options.sites.every((site) => !site.canPost)).toBe(true);
  });
});

describe('PoQuotationsService.findById', () => {
  it("adds each line's problems and counts the lines that have any", async () => {
    const items = [
      {
        id: 'line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-strip',
        uomSymbol: 'strip',
        inventoryItemName: 'Paracetamol',
        mrp: null,
        mrpId: null,
      },
      {
        id: 'line-2',
        inventoryItemId: 'item-2',
        uomId: 'uom-strip',
        uomSymbol: 'strip',
        inventoryItemName: 'Zincovit',
        mrp: null,
        mrpId: null,
      },
    ];
    const service = new PoQuotationsService(
      transaction,
      {
        findDetail: jest.fn().mockResolvedValue({ ...quotation, items }),
      } as unknown as SupplierQuotationsDomainService,
      {
        findByItemAndUnit: jest.fn((_supplierId: string, inventoryItemId: string) =>
          Promise.resolve({ id: `si-${inventoryItemId}` }),
        ),
      } as unknown as SupplierItemsDomainService,
      {
        findOrderCurrencyCodes: jest.fn().mockResolvedValue(['INR']),
        findPricesStartingOn: jest.fn().mockResolvedValue([]),
      } as unknown as SupplierItemPricesDomainService,
      {
        findAllowedUomIdsForItems: jest.fn().mockResolvedValue(
          new Map([
            ['item-1', ['uom-strip']],
            ['item-2', []],
          ]),
        ),
      } as unknown as InventoryItemsDomainService,
      {} as InventoryItemMrpsDomainService,
      settings({}),
      {
        assertQuantitiesFit: jest.fn(),
        priceAtUsualContent: jest.fn((_itemId, _uomId, entered) => Promise.resolve({ ...entered, contentPrice: null })),
      } as unknown as UomConversionsDomainService,
    );
    const detail = await service.findById('q-1');
    expect(detail.problemLineCount).toBe(1);
    expect(detail.items[0].problems).toEqual([]);
    expect(detail.items[1].problems).toEqual([expect.objectContaining({ code: 'UNIT_NOT_USABLE' })]);
  });
});

describe('PoQuotationsService.removePosting', () => {
  function setup(inUse: { supplierItemIds?: string[]; mrpIds?: string[] }) {
    const restoreQuotedCode = jest.fn().mockResolvedValue(true);
    const deleteItem = jest.fn((id: string) => Promise.resolve(!(inUse.supplierItemIds ?? []).includes(id)));
    const deleteMrp = jest.fn((id: string) => Promise.resolve(!(inUse.mrpIds ?? []).includes(id)));
    const removePosting = jest.fn();
    const service = new PoQuotationsService(
      transaction,
      {
        requireQuotation: jest.fn().mockResolvedValue({ ...quotation, postedAt: new Date() }),
        findPostingChanges: jest.fn().mockResolvedValue([
          { kind: SupplierQuotationPostingChangeKindValues.MRP_CREATED, mrpId: 'mrp-1', supplierItemId: null },
          {
            kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CREATED,
            supplierItemId: 'si-new',
            mrpId: null,
          },
          {
            kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET,
            supplierItemId: 'si-old',
            mrpId: null,
            previousSupplierItemCode: null,
            supplierItemCode: 'SBD-PCM-500',
          },
        ]),
        removePosting,
        assertCanBecomeDraft: jest.fn(),
      } as unknown as SupplierQuotationsDomainService,
      { restoreQuotedCode, deleteQuotedIfUnused: deleteItem } as unknown as SupplierItemsDomainService,
      { removeQuotationPrices: jest.fn().mockResolvedValue(3) } as unknown as SupplierItemPricesDomainService,
      {} as InventoryItemsDomainService,
      { deleteQuotedIfUnused: deleteMrp } as unknown as InventoryItemMrpsDomainService,
      settings({}),
      {
        assertQuantitiesFit: jest.fn(),
        priceAtUsualContent: jest.fn((_itemId, _uomId, entered) => Promise.resolve({ ...entered, contentPrice: null })),
      } as unknown as UomConversionsDomainService,
    );
    return { service, restoreQuotedCode, deleteItem, deleteMrp, removePosting };
  }

  it('takes back the prices, puts back replaced codes and deletes what it created', async () => {
    const { service, restoreQuotedCode, deleteItem, deleteMrp, removePosting } = setup({});
    await expect(service.removePosting('q-1')).resolves.toEqual({
      success: true,
      message: 'Removed 3 prices from the purchasing organization.',
    });
    expect(deleteMrp).toHaveBeenCalledWith('mrp-1');
    expect(deleteItem).toHaveBeenCalledWith('si-new');
    expect(restoreQuotedCode).toHaveBeenCalledWith('si-old', null, 'SBD-PCM-500');
    expect(removePosting).toHaveBeenCalledTimes(1);
  });

  it('keeps what other records use by now and says so', async () => {
    const { service } = setup({ supplierItemIds: ['si-new'], mrpIds: ['mrp-1'] });
    await expect(service.removePosting('q-1')).resolves.toEqual({
      success: true,
      message:
        'Removed 3 prices from the purchasing organization. Kept 1 supplier item and 1 MRP the posting created, as other records now use them.',
    });
  });
});

describe('PoQuotationsService.addItem MRP', () => {
  function setup(rules: Rules & { recordedMrps?: bigint[] }) {
    const addItem = jest.fn();
    const service = new PoQuotationsService(
      transaction,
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
        hasAmount: jest.fn((_line: unknown, _currency: string, amount: bigint) =>
          Promise.resolve((rules.recordedMrps ?? []).includes(amount)),
        ),
      } as unknown as InventoryItemMrpsDomainService,
      settings(rules),
      {
        assertQuantitiesFit: jest.fn(),
        priceAtUsualContent: jest.fn((_itemId, _uomId, entered) => Promise.resolve({ ...entered, contentPrice: null })),
      } as unknown as UomConversionsDomainService,
    );
    return { service, addItem };
  }

  const lineFields = {
    quotationId: 'q-1',
    inventoryItemId: 'item-1',
    uomId: 'uom-strip',
    unitPrice: { currency: 'INR' as const, value: '25.00' },
  };
  const quotedMrp = { currency: 'INR' as const, value: '35.72' };

  it("stores the quoted price's quantity breaks lowest quantity first, and refuses ones in another currency", async () => {
    const { service, addItem } = setup({ canAddMrps: true });
    await service.addItem({
      ...lineFields,
      scales: [
        { fromQty: 500, unitPrice: { currency: 'INR', value: '8.50' } },
        { fromQty: 100, unitPrice: { currency: 'INR', value: '9.00' } },
      ],
    });
    expect(addItem).toHaveBeenCalledWith(quotation, expect.anything(), expect.anything(), 'INR', null, [
      { fromQty: 100, unitPrice: '900', contentUnitPrice: null },
      { fromQty: 500, unitPrice: '850', contentUnitPrice: null },
    ]);
    await expect(
      service.addItem({ ...lineFields, scales: [{ fromQty: 100, unitPrice: { currency: 'USD', value: '9.00' } }] }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Quantity Breaks Not Valid' }) });
  });

  it('keeps a quoted MRP on the line in minor units, recording nothing on the item', async () => {
    const { service, addItem } = setup({ canAddMrps: true });
    await service.addItem({ ...lineFields, mrp: quotedMrp });
    expect(addItem).toHaveBeenCalledWith(quotation, expect.anything(), expect.anything(), 'INR', 3572n, []);
  });

  it("takes one of the item's MRPs while the organization does not let the purchasing org record MRPs", async () => {
    const { service, addItem } = setup({ canAddMrps: false, recordedMrps: [3572n] });
    await service.addItem({ ...lineFields, mrp: quotedMrp });
    expect(addItem).toHaveBeenCalledWith(quotation, expect.anything(), expect.anything(), 'INR', 3572n, []);
  });

  it('refuses an MRP the item lacks while the organization does not let the purchasing org record MRPs', async () => {
    const { service, addItem } = setup({ canAddMrps: false });
    await expect(service.addItem({ ...lineFields, mrp: quotedMrp })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'MRP Not Recorded',
        errors: [{ field: 'mrp', message: "Not one of the item's MRPs" }],
      }),
    });
    expect(addItem).not.toHaveBeenCalled();
  });

  it('refuses a supplier code while the organization does not let the purchasing org add supplier items', async () => {
    const { service, addItem } = setup({ canAddSupplierItems: false });
    await expect(service.addItem({ ...lineFields, supplierItemCode: 'SBD-PCM-500' })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Code Not Allowed' }),
    });
    expect(addItem).not.toHaveBeenCalled();
  });

  it('adds a line without a code or MRP while the purchasing org may add neither', async () => {
    const { service, addItem } = setup({ canAddSupplierItems: false, canAddMrps: false });
    await service.addItem(lineFields);
    expect(addItem).toHaveBeenCalledWith(quotation, expect.anything(), expect.anything(), 'INR', null, []);
  });
});
