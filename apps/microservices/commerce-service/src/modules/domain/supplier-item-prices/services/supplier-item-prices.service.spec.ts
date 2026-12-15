import 'reflect-metadata';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { type PurchaseType, PurchaseTypeValues } from '@/db/schema/enums';
import type { AddSupplierItemPriceDto } from '../dto/request/add-supplier-item-price.dto';
import type { ItemSupplierPriceComparisonsRepository } from '../repositories/item-supplier-price-comparisons.repository';
import type { PriceTimelineLineRow, PriceTimelineRepository } from '../repositories/price-timeline.repository';
import type {
  PriceInForceRow,
  SupplierItemPricesDomainRepository,
} from '../repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from './supplier-item-prices.service';

const atSite = { siteId: 'site-1', purchasingOrgId: 'po-1' };

function serviceWith(repository: Record<string, unknown>, timeline: Record<string, unknown> = {}) {
  return new SupplierItemPricesDomainService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    repository as unknown as SupplierItemPricesDomainRepository,
    {} as ItemSupplierPriceComparisonsRepository,
    timeline as unknown as PriceTimelineRepository,
  );
}

describe('SupplierItemPricesDomainService.resolvePriceForOrderLine', () => {
  it('returns the price row the repository resolves for the site in its purchasing organization on the date', async () => {
    const price = { id: 'price-1', schemeBuyQty: 10, schemeFreeQty: 1 };
    const repository = { resolvePrice: jest.fn().mockResolvedValue(price) };
    const service = serviceWith(repository);
    await expect(service.resolvePriceForOrderLine('si-1', atSite, '2026-11-01')).resolves.toBe(price);
    expect(repository.resolvePrice).toHaveBeenCalledWith('si-1', atSite, '2026-11-01');
  });
});

describe('SupplierItemPricesDomainService.findPricesInForceBySupplier', () => {
  function setup(rows: Partial<PriceInForceRow>[]) {
    const repository = {
      findPricesInForceAtSite: jest.fn().mockResolvedValue(
        rows.map((row) => ({
          supplierId: 'sup-1',
          siteId: null,
          mrpId: null,
          mrpRank: 1,
          unitPrice: 1000n,
          currencyCode: 'INR',
          schemeBuyQty: null,
          schemeFreeQty: null,
          validFrom: '2026-01-01',
          uomId: 'uom-strip',
          uomSymbol: 'strip',
          ...row,
        })),
      ),
    };
    return { service: serviceWith(repository), repository };
  }

  it("takes the purchasing organization's price in force with the later start", async () => {
    const { service } = setup([
      { unitPrice: 1250n, validFrom: '2026-03-01', schemeBuyQty: 10, schemeFreeQty: 1 },
      { unitPrice: 1100n, validFrom: '2026-01-01' },
    ]);
    const price = (await service.findPricesInForceBySupplier('item-1', 'uom-strip', atSite, ['sup-1'])).get('sup-1');
    expect(price).toEqual(
      expect.objectContaining({
        unitPrice: expect.objectContaining({ currency: 'INR', value: '12.50' }),
        uomId: 'uom-strip',
        uomSymbol: 'strip',
        schemeBuyQty: 10,
        schemeFreeQty: 1,
      }),
    );
  });

  it("takes the site's own price in force over a later one for all sites", async () => {
    const { service } = setup([
      { unitPrice: 1250n, validFrom: '2026-03-01' },
      { siteId: 'site-1', unitPrice: 1180n, validFrom: '2026-01-01' },
      { unitPrice: 1100n, validFrom: '2026-02-01' },
    ]);
    const price = (await service.findPricesInForceBySupplier('item-1', 'uom-strip', atSite, ['sup-1'])).get('sup-1');
    expect(price?.unitPrice.value).toBe('11.80');
  });

  it("takes the price for the item's MRP over a site's own price for any MRP", async () => {
    const { service } = setup([
      { siteId: 'site-1', unitPrice: 2600n, validFrom: '2026-03-01' },
      { mrpId: 'mrp-50', mrpRank: 0, unitPrice: 3300n, validFrom: '2026-01-01' },
    ]);
    const price = (await service.findPricesInForceBySupplier('item-1', 'uom-strip', atSite, ['sup-1'])).get('sup-1');
    expect(price?.unitPrice.value).toBe('33.00');
  });

  it('reads the purchasing organization once for many suppliers, leaving out those with no price', async () => {
    const { service, repository } = setup([{ supplierId: 'sup-1' }, { supplierId: 'sup-2', unitPrice: 800n }]);
    const prices = await service.findPricesInForceBySupplier('item-1', 'uom-strip', atSite, [
      'sup-1',
      'sup-2',
      'sup-3',
    ]);
    expect(repository.findPricesInForceAtSite).toHaveBeenCalledTimes(1);
    expect(repository.findPricesInForceAtSite).toHaveBeenCalledWith(
      'item-1',
      'uom-strip',
      ['sup-1', 'sup-2', 'sup-3'],
      atSite,
      undefined,
    );
    expect(prices.get('sup-1')?.unitPrice.value).toBe('10.00');
    expect(prices.get('sup-2')?.unitPrice.value).toBe('8.00');
    expect(prices.has('sup-3')).toBe(false);
  });

  it('reads nothing for no suppliers', async () => {
    const { service, repository } = setup([]);
    await expect(service.findPricesInForceBySupplier('item-1', 'uom-strip', atSite, [])).resolves.toEqual(new Map());
    expect(repository.findPricesInForceAtSite).not.toHaveBeenCalled();
  });
});

describe('SupplierItemPricesDomainService.addPrice', () => {
  const dto = {
    supplierItemId: 'si-1',
    unitPrice: { currency: 'INR', value: '12.50' },
    validFrom: '2026-12-01',
  } as AddSupplierItemPriceDto;

  function setup(
    options: { currencies?: { currencyCode: string; currencyCodes: string[] }; purchaseType?: PurchaseType } = {},
  ) {
    const currencies = 'currencies' in options ? options.currencies : { currencyCode: 'INR', currencyCodes: ['INR'] };
    const create = jest.fn((row: Record<string, unknown>) =>
      Promise.resolve({ id: 'price-new', createdAt: new Date('2026-11-30T00:00:00Z'), ...row }),
    );
    const repository = {
      findPriceContext: jest.fn().mockResolvedValue({ supplierId: 'sup-1', inventoryItemId: 'item-1', uomId: 'strip' }),
      findOrderCurrencies: jest
        .fn()
        .mockResolvedValue(
          currencies && { ...currencies, purchaseType: options.purchaseType ?? PurchaseTypeValues.STANDARD },
        ),
      hasPriceOnOrAfter: jest.fn().mockResolvedValue(false),
      closeOpenPrice: jest.fn(),
      findMrp: jest
        .fn()
        .mockResolvedValue({ id: 'mrp-40', inventoryItemId: 'item-1', uomId: 'strip', currencyCode: 'INR' }),
      create,
    };
    return { service: serviceWith(repository), repository, create };
  }

  const forAllSites = { purchasingOrgId: 'po-1', siteId: null };

  it("adds the purchasing organization's price for all its sites, delimiting its open one", async () => {
    const { service, repository, create } = setup();
    const response = await service.addPrice(dto, forAllSites);
    expect(repository.findOrderCurrencies).toHaveBeenCalledWith('sup-1', 'po-1');
    expect(repository.closeOpenPrice).toHaveBeenCalledWith('si-1', { ...forAllSites, mrpId: null }, '2026-12-01');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        purchasingOrganizationId: 'po-1',
        siteId: null,
        unitPrice: 1250n,
        currencyCode: 'INR',
      }),
    );
    expect(response.message).toBe('Price added successfully.');
    expect(response.data?.purchasingOrganizationId).toBe('po-1');
    expect(response.data?.siteId).toBeNull();
  });

  it("adds a site's own price, delimiting only the site's open one", async () => {
    const { service, repository, create } = setup();
    const forSite = { purchasingOrgId: 'po-1', siteId: 'site-1' };
    const response = await service.addPrice(dto, forSite);
    expect(repository.hasPriceOnOrAfter).toHaveBeenCalledWith('si-1', { ...forSite, mrpId: null }, '2026-12-01');
    expect(repository.closeOpenPrice).toHaveBeenCalledWith('si-1', { ...forSite, mrpId: null }, '2026-12-01');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ purchasingOrganizationId: 'po-1', siteId: 'site-1' }),
    );
    expect(response.data?.siteId).toBe('site-1');
  });

  it("adds a price for one MRP, delimiting only that MRP's open price", async () => {
    const { service, repository, create } = setup();
    await service.addPrice({ ...dto, mrpId: 'mrp-40' }, forAllSites);
    expect(repository.closeOpenPrice).toHaveBeenCalledWith('si-1', { ...forAllSites, mrpId: 'mrp-40' }, '2026-12-01');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ siteId: null, mrpId: 'mrp-40' }));
  });

  it('rejects a supplier not enrolled in the purchasing organization', async () => {
    const { service, create } = setup({ currencies: undefined });
    await expect(service.addPrice(dto, forAllSites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Not Enrolled' }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a currency the purchasing organization does not order from the supplier in', async () => {
    const { service } = setup({ currencies: { currencyCode: 'USD', currencyCodes: ['USD'] } });
    await expect(service.addPrice(dto, forAllSites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Currency Not Accepted' }),
    });
  });

  it('rejects pricing an internal supplier, which supplies by stock transfer', async () => {
    const { service, create } = setup({ purchaseType: PurchaseTypeValues.STOCK_TRANSFER });
    await expect(service.addPrice(dto, forAllSites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Internal Supplier' }),
    });
    expect(create).not.toHaveBeenCalled();
  });
});

describe('SupplierItemPricesDomainService.recordOrderPrice', () => {
  const order = {
    unitPrice: 2850n,
    currencyCode: 'INR',
    schemeBuyQty: null,
    schemeFreeQty: null,
    orderDate: '2026-11-17',
    poNumber: 'PO-1',
  };
  const at = { purchasingOrgId: 'po-1', siteId: 'site-1' };

  function setup(current: Record<string, unknown> | undefined) {
    const repository = {
      hasPriceOnOrAfter: jest.fn().mockResolvedValue(false),
      resolvePrice: jest.fn().mockResolvedValue(current),
      closeOpenPrice: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'price-new' }),
    };
    return { service: serviceWith(repository), repository };
  }

  it("records what the order paid as the order's purchasing organization's price for all sites", async () => {
    const { service, repository } = setup({
      siteId: null,
      unitPrice: 3000n,
      currencyCode: 'INR',
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    await expect(service.recordOrderPrice('si-1', at, order)).resolves.toBe(true);
    expect(repository.resolvePrice).toHaveBeenCalledWith('si-1', at, '2026-11-17');
    expect(repository.hasPriceOnOrAfter).toHaveBeenCalledWith(
      'si-1',
      { purchasingOrgId: 'po-1', siteId: null, mrpId: null },
      '2026-11-17',
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ purchasingOrganizationId: 'po-1', siteId: null, unitPrice: 2850n }),
    );
  });

  it("records it as the site's own price when the site pays its own there", async () => {
    const { service, repository } = setup({
      siteId: 'site-1',
      unitPrice: 3000n,
      currencyCode: 'INR',
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    await expect(service.recordOrderPrice('si-1', at, order)).resolves.toBe(true);
    expect(repository.closeOpenPrice).toHaveBeenCalledWith(
      'si-1',
      { purchasingOrgId: 'po-1', siteId: 'site-1', mrpId: null },
      '2026-11-17',
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ purchasingOrganizationId: 'po-1', siteId: 'site-1', unitPrice: 2850n }),
    );
  });

  it("records the price for the MRP the order line names, delimiting only that MRP's", async () => {
    const { service, repository } = setup({
      siteId: null,
      mrpId: null,
      unitPrice: 3000n,
      currencyCode: 'INR',
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    await expect(service.recordOrderPrice('si-1', at, { ...order, mrpId: 'mrp-40' })).resolves.toBe(true);
    expect(repository.resolvePrice).toHaveBeenCalledWith('si-1', { ...at, mrpId: 'mrp-40' }, '2026-11-17');
    expect(repository.closeOpenPrice).toHaveBeenCalledWith(
      'si-1',
      { purchasingOrgId: 'po-1', siteId: null, mrpId: 'mrp-40' },
      '2026-11-17',
    );
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ mrpId: 'mrp-40', unitPrice: 2850n }));
  });

  it('leaves prices alone when the price in force there already says the same', async () => {
    const { service, repository } = setup({
      mrpId: null,
      unitPrice: 2850n,
      currencyCode: 'INR',
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    await expect(service.recordOrderPrice('si-1', at, order)).resolves.toBe(false);
    expect(repository.create).not.toHaveBeenCalled();
  });
});

describe('SupplierItemPricesDomainService.findPriceHistory', () => {
  const row = (fields: Record<string, unknown>) => ({
    purchasingOrganizationId: 'po-1',
    siteId: null,
    mrpId: null,
    mrpRank: 1,
    currencyCode: 'INR',
    validTo: null,
    ...fields,
  });

  function setup(rows: Record<string, unknown>[]) {
    const repository = {
      findPriceContext: jest.fn().mockResolvedValue({ supplierId: 'sup-1', inventoryItemId: 'item-1', uomId: 'strip' }),
      findPriceHistory: jest.fn().mockResolvedValue(rows),
    };
    return { service: serviceWith(repository), repository };
  }

  const context = (siteIds: string[] = []) => [
    { field: 'currency', operator: 'equals' as const, value: 'INR' },
    ...(siteIds.length ? [{ field: 'sites', operator: 'isAnyOf' as const, value: siteIds }] : []),
  ];
  const at = { purchasingOrgId: 'po-1', siteIds: ['site-1', 'site-2'] };
  const windowsOf = (history: { lines: { siteId: string; windows: { id: string }[] }[] }, siteId: string) =>
    history.lines.find((line) => line.siteId === siteId)?.windows.map((window) => window.id);

  it("draws each site's own prices and those for all sites only on the days its own leave uncovered", async () => {
    const { service } = setup([
      row({ id: 'all-1', unitPrice: 1000n, validFrom: '2026-01-01', validTo: '2026-05-31' }),
      row({ id: 'all-2', unitPrice: 1100n, validFrom: '2026-06-01' }),
      row({ id: 'own-1', siteId: 'site-1', unitPrice: 900n, validFrom: '2026-03-01', validTo: '2026-03-31' }),
      row({ id: 'own-2', siteId: 'site-1', unitPrice: 950n, validFrom: '2026-07-01', validTo: '2026-07-15' }),
    ]);
    const history = await service.findPriceHistory('si-1', context(['site-1']), at);
    expect(history.lines.map((line) => line.siteId)).toEqual(['site-1']);
    expect(
      history.lines[0].windows.map((window) => [window.id, window.validFrom, window.validTo, window.unitPrice.value]),
    ).toEqual([
      ['all-1', '2026-01-01', '2026-02-28', '10.00'],
      ['own-1', '2026-03-01', '2026-03-31', '9.00'],
      ['all-1', '2026-04-01', '2026-05-31', '10.00'],
      ['all-2', '2026-06-01', '2026-06-30', '11.00'],
      ['own-2', '2026-07-01', '2026-07-15', '9.50'],
      ['all-2', '2026-07-16', null, '11.00'],
    ]);
  });

  it('charts every site of the purchasing organization when none is chosen, each by what it pays', async () => {
    const { service } = setup([
      row({ id: 'all-1', unitPrice: 1000n, validFrom: '2026-01-01' }),
      row({ id: 'own-2', siteId: 'site-2', unitPrice: 900n, validFrom: '2026-03-01' }),
    ]);
    const history = await service.findPriceHistory('si-1', context(), at);
    expect(windowsOf(history, 'site-1')).toEqual(['all-1']);
    expect(windowsOf(history, 'site-2')).toEqual(['all-1', 'own-2']);
  });

  it('charts at most 8 chosen sites, but every site of the purchasing organization when none is chosen', async () => {
    const siteIds = Array.from({ length: 10 }, (_, index) => `site-${index}`);
    const { service } = setup([row({ id: 'all-1', unitPrice: 1000n, validFrom: '2026-01-01' })]);
    const everySite = await service.findPriceHistory('si-1', context(), { purchasingOrgId: 'po-1', siteIds });
    expect(everySite.lines).toHaveLength(10);
    const chosen = await service.findPriceHistory('si-1', context(siteIds), { purchasingOrgId: 'po-1', siteIds });
    expect(chosen.lines).toHaveLength(8);
  });

  it('ignores a chosen site outside the purchasing organization', async () => {
    const { service } = setup([row({ id: 'all-1', unitPrice: 1000n, validFrom: '2026-01-01' })]);
    const history = await service.findPriceHistory('si-1', context(['site-x']), at);
    expect(history.lines.map((line) => line.siteId)).toEqual(['site-1', 'site-2']);
  });

  it("shows the MRP's own prices and those for any MRP only on the days the MRP's leave uncovered", async () => {
    const { service } = setup([
      row({ id: 'any-1', unitPrice: 2600n, validFrom: '2026-01-01' }),
      row({
        id: 'mrp-1',
        mrpId: 'mrp-50',
        mrpRank: 0,
        unitPrice: 3300n,
        validFrom: '2026-03-01',
        validTo: '2026-03-31',
      }),
    ]);
    const history = await service.findPriceHistory('si-1', context(['site-1']), at);
    expect(history.lines[0].windows.map((window) => [window.id, window.validFrom, window.validTo])).toEqual([
      ['any-1', '2026-01-01', '2026-02-28'],
      ['mrp-1', '2026-03-01', '2026-03-31'],
      ['any-1', '2026-04-01', null],
    ]);
  });

  it('draws no line for a site without a price, and none without a currency', async () => {
    const { service, repository } = setup([
      row({ id: 'own-1', siteId: 'site-1', unitPrice: 900n, validFrom: '2026-01-01' }),
    ]);
    const history = await service.findPriceHistory('si-1', context(), at);
    expect(history.lines.map((line) => line.siteId)).toEqual(['site-1']);
    expect(await service.findPriceHistory('si-1', [], at)).toEqual({ currency: null, lines: [] });
    expect(repository.findPriceHistory).toHaveBeenCalledTimes(1);
  });
});

describe('SupplierItemPricesDomainService.updatePrice', () => {
  const existing = { id: 'price-1', source: 'MANUAL', mrpId: 'mrp-50', currencyCode: 'INR', validFrom: '2999-01-01' };

  function setup() {
    const repository = { findPriceById: jest.fn().mockResolvedValue(existing), updatePrice: jest.fn() };
    return { service: serviceWith(repository), repository };
  }

  it("refuses to change a price's MRP", async () => {
    const { service } = setup();
    await expect(service.updatePrice({ id: 'price-1', mrpId: 'mrp-40' } as never)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'MRP Fixed' }),
    });
  });

  it('refuses to move a price for an MRP into another currency', async () => {
    const { service } = setup();
    await expect(
      service.updatePrice({ id: 'price-1', unitPrice: { currency: 'USD', value: 100n } } as never),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Currency Fixed' }) });
  });
});

describe('SupplierItemPricesDomainService prices in force', () => {
  const inForce = { id: 'price-1', source: 'MANUAL', mrpId: null, currencyCode: 'INR', validFrom: '2020-01-01' };

  function setup() {
    const repository = { findPriceById: jest.fn().mockResolvedValue(inForce), updatePrice: jest.fn() };
    return { service: serviceWith(repository), repository };
  }

  it('keeps the terms of a price in force for a caller without the right', async () => {
    const { service } = setup();
    await expect(service.updatePrice({ id: 'price-1', schemeBuyQty: 9 } as never)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Price In Force' }),
    });
  });

  it('keeps a price in force for a caller who may not delete it', async () => {
    const { service } = setup();
    await expect(service.deletePrice('price-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Price In Force' }),
    });
  });

  it('lets a caller with the right past the in-force rule', async () => {
    const { service } = setup();
    await expect(
      service.updatePrice({ id: 'price-1', schemeBuyQty: 9 } as never, { inForce: true }),
    ).rejects.not.toMatchObject({
      response: expect.objectContaining({ label: 'Price In Force' }),
    });
  });
});

describe('SupplierItemPricesDomainService.postQuotationPrices', () => {
  const line = {
    supplierItemId: 'si-cocoa',
    itemLabel: 'Cocoa Powder (pack)',
    currencyCode: 'INR',
    unitPrice: 15800n,
    mrpId: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
  };
  const scope = { purchasingOrgId: 'po-1', siteId: 'site-1' };

  function setup(
    options: {
      next?: { validFrom: string };
      startsSameDay?: boolean;
      covering?: { unitPrice: bigint; currencyCode: string };
      everySite?: { unitPrice: bigint; currencyCode: string };
    } = {},
  ) {
    const create = jest.fn((data: Record<string, unknown>) => Promise.resolve({ id: 'price-new', ...data }));
    const closePriceCovering = jest.fn();
    const repository = {
      hasPriceStartingOn: jest.fn().mockResolvedValue(options.startsSameDay ?? false),
      findNextPrice: jest.fn().mockResolvedValue(options.next),
      findPriceCovering: jest.fn((_id: string, stratum: { siteId: string | null }) =>
        Promise.resolve(stratum.siteId === null ? options.everySite : options.covering),
      ),
      closePriceCovering,
      create,
      updatePriceRow: jest.fn(),
    };
    return { service: serviceWith(repository), create, closePriceCovering };
  }

  it('fits a price into the gap before a later price, ending the day before it begins', async () => {
    const { service, create, closePriceCovering } = setup({ next: { validFrom: '2027-01-01' } });
    await service.postQuotationPrices('q-1', scope, [line], { validFrom: '2026-12-01', validTo: null, note: null });
    expect(closePriceCovering).toHaveBeenCalledWith('si-cocoa', { ...scope, mrpId: null }, '2026-12-01');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ validFrom: '2026-12-01', validTo: '2026-12-31' }));
  });

  it("keeps the quotation's own end when it comes before the later price", async () => {
    const { service, create } = setup({ next: { validFrom: '2027-01-01' } });
    await service.postQuotationPrices('q-1', scope, [line], {
      validFrom: '2026-12-01',
      validTo: '2026-12-15',
      note: null,
    });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ validTo: '2026-12-15' }));
  });

  it('runs open-ended when no later price follows', async () => {
    const { service, create } = setup();
    await service.postQuotationPrices('q-1', scope, [line], { validFrom: '2026-12-01', validTo: null, note: null });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ validTo: null }));
  });

  it('returns each price written with a copy of the price it replaced there', async () => {
    const { service } = setup({ covering: { unitPrice: 15000n, currencyCode: 'INR' } });
    const posted = await service.postQuotationPrices('q-1', scope, [line], {
      validFrom: '2026-12-01',
      validTo: null,
      note: null,
    });
    expect(posted).toEqual([
      {
        supplierItemId: 'si-cocoa',
        siteId: 'site-1',
        mrpId: null,
        unitPrice: 15800n,
        currencyCode: 'INR',
        replaced: { unitPrice: 15000n, currencyCode: 'INR' },
      },
    ]);
  });

  it("compares a site's first own price with the price it paid for every site", async () => {
    const { service } = setup({ everySite: { unitPrice: 12900n, currencyCode: 'INR' } });
    const [posted] = await service.postQuotationPrices('q-1', scope, [line], {
      validFrom: '2026-12-01',
      validTo: null,
      note: null,
    });
    expect(posted.replaced).toEqual({ unitPrice: 12900n, currencyCode: 'INR' });
  });

  it("keeps the site's own price as the one replaced over the price for every site", async () => {
    const { service } = setup({
      covering: { unitPrice: 15000n, currencyCode: 'INR' },
      everySite: { unitPrice: 12900n, currencyCode: 'INR' },
    });
    const [posted] = await service.postQuotationPrices('q-1', scope, [line], {
      validFrom: '2026-12-01',
      validTo: null,
      note: null,
    });
    expect(posted.replaced).toEqual({ unitPrice: 15000n, currencyCode: 'INR' });
  });

  it('returns no replaced price where none was in force', async () => {
    const { service } = setup();
    const [posted] = await service.postQuotationPrices('q-1', scope, [line], {
      validFrom: '2026-12-01',
      validTo: null,
      note: null,
    });
    expect(posted.replaced).toBeNull();
  });

  it('refuses a price starting the same day as one already there, naming the item', async () => {
    const { service, create } = setup({ startsSameDay: true });
    await expect(
      service.postQuotationPrices('q-1', scope, [line], { validFrom: '2026-12-01', validTo: null, note: null }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Price Starts Same Day',
        detail: 'Cocoa Powder (pack) already has a price starting 2026-12-01.',
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });
});

describe('SupplierItemPricesDomainService.findPriceTimelineForTable', () => {
  const line = (mrpId: string | null): PriceTimelineLineRow => ({
    supplierItemId: 'si-1',
    inventoryItemId: 'item-1',
    inventoryItemName: 'Item 1',
    supplierId: 'sup-1',
    supplierName: 'Supplier 1',
    supplierCode: 'sup-1',
    supplierItemCode: null,
    uomId: 'uom-1',
    uomSymbol: 'strip',
    mrpId,
    mrpAmount: mrpId ? 5000n : null,
    mrpCurrencyCode: mrpId ? 'INR' : null,
  });
  const price = (id: string, mrpId: string | null, siteId: string | null, validFrom: string) => ({
    id,
    supplierItemId: 'si-1',
    mrpId,
    siteId,
    validFrom,
    validTo: null,
    unitPrice: 1000n,
    currencyCode: 'INR',
    schemeBuyQty: null,
    schemeFreeQty: null,
    source: 'MANUAL',
    quotationId: null,
  });
  const tableState = (context: { field: string; operator: 'equals'; value: string }[]) => ({
    filters: { panel: [], context: [{ field: 'asOf', operator: 'equals' as const, value: '2026-12-12' }, ...context] },
    sort: [],
    search: null,
    pagination: { limit: 20, offset: 0 },
  });

  function setup(lines: PriceTimelineLineRow[]) {
    const timeline = {
      linesAt: jest.fn(() => ({})),
      priceOnAsOf: jest.fn(() => ({})),
      fieldMap: jest.fn(() => ({})),
      order: jest.fn(() => []),
      findForTable: jest.fn().mockResolvedValue({ result: lines, count: lines.length }),
      findShownPrices: jest
        .fn()
        .mockResolvedValue([
          price('all', null, null, '2026-01-01'),
          price('own', null, 'site-1', '2026-06-01'),
          price('mrp', 'mrp-1', null, '2026-03-01'),
        ]),
    };
    return { service: serviceWith({}, timeline), timeline };
  }

  it('draws a line per MRP from that MRP’s own prices, the site’s own before all its sites’', async () => {
    const { service, timeline } = setup([line(null), line('mrp-1')]);
    const { result } = await service.findPriceTimelineForTable(
      { inventoryItemId: 'item-1' },
      atSite,
      tableState([]) as never,
    );
    expect(timeline.linesAt).toHaveBeenCalledWith(
      { inventoryItemId: 'item-1' },
      { ...atSite, mrpId: null },
      {
        window: null,
        asOf: '2026-12-12',
      },
    );
    expect(
      result.map((row) => `${row.key} ${row.spans.map((span) => `${span.priceId}@${span.from}`).join(',')}`),
    ).toEqual(['si-1 all@2026-01-01,own@2026-06-01', 'si-1:mrp-1 mrp@2026-03-01']);
    expect(result[1]?.mrp).toEqual({ currency: 'INR', value: '50.00' });
  });

  it('prices one line per supplier item for the MRP in the context, its own prices first', async () => {
    const { service, timeline } = setup([line(null)]);
    const { result } = await service.findPriceTimelineForTable(
      { inventoryItemId: 'item-1' },
      atSite,
      tableState([{ field: 'mrp', operator: 'equals', value: '01a18305-0000-7000-8000-000000000001' }]) as never,
    );
    expect(timeline.findShownPrices).toHaveBeenCalledWith(
      ['si-1'],
      { ...atSite, mrpId: '01a18305-0000-7000-8000-000000000001' },
      { window: null, asOf: '2026-12-12' },
    );
    expect(result[0]?.spans.map((span) => span.priceId)).toEqual(['all', 'mrp']);
  });
});
