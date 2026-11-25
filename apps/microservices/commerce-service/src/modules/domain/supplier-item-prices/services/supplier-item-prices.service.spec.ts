import 'reflect-metadata';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { SupplierPriceLevelValues } from '../dto/entity/supplier-item-price-in-force.dto';
import type { ItemSupplierPriceComparisonsRepository } from '../repositories/item-supplier-price-comparisons.repository';
import type {
  PriceInForceRow,
  SupplierItemPricesDomainRepository,
} from '../repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from './supplier-item-prices.service';

describe('SupplierItemPricesDomainService.resolvePriceForOrderLine', () => {
  it('returns the price row the repository resolves for the site on the date, without the price context check', async () => {
    const price = { id: 'price-1', schemeBuyQty: 10, schemeFreeQty: 1 };
    const repository = { resolvePrice: jest.fn().mockResolvedValue(price) };
    const service = new SupplierItemPricesDomainService(
      {} as PrimaryDatabaseService,
      repository as unknown as SupplierItemPricesDomainRepository,
      {} as ItemSupplierPriceComparisonsRepository,
    );
    await expect(service.resolvePriceForOrderLine('si-1', 'site-1', '2026-11-01')).resolves.toBe(price);
    expect(repository.resolvePrice).toHaveBeenCalledWith('si-1', 'site-1', '2026-11-01');
  });
});

describe('SupplierItemPricesDomainService.findPricesInForceBySupplier', () => {
  function setup(rows: Partial<PriceInForceRow>[]) {
    const repository = {
      findPricesInForceAtSite: jest.fn().mockResolvedValue(
        rows.map((row) => ({
          supplierId: 'sup-1',
          siteId: null,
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
    const service = new SupplierItemPricesDomainService(
      {} as PrimaryDatabaseService,
      repository as unknown as SupplierItemPricesDomainRepository,
      {} as ItemSupplierPriceComparisonsRepository,
    );
    return { service, repository };
  }

  it("takes the site's own price over the legal entity's, whichever the read returns first", async () => {
    const { service } = setup([
      { siteId: 'site-1', unitPrice: 900n, schemeBuyQty: 10, schemeFreeQty: 1 },
      { siteId: null, unitPrice: 1000n, validFrom: '2026-06-01' },
    ]);
    const prices = await service.findPricesInForceBySupplier('item-1', 'uom-strip', 'site-1', ['sup-1']);
    expect(prices.get('sup-1')).toEqual(
      expect.objectContaining({
        unitPrice: expect.objectContaining({ currency: 'INR', value: '9.00' }),
        level: SupplierPriceLevelValues.SITE,
        uomId: 'uom-strip',
        uomSymbol: 'strip',
        schemeBuyQty: 10,
        schemeFreeQty: 1,
      }),
    );
  });

  it("falls back to the legal entity's price where the site has none in force, the later start winning", async () => {
    const { service } = setup([
      { siteId: null, unitPrice: 1250n, validFrom: '2026-03-01' },
      { siteId: null, unitPrice: 1100n, validFrom: '2026-01-01' },
    ]);
    const price = (await service.findPricesInForceBySupplier('item-1', 'uom-strip', 'site-1', ['sup-1'])).get('sup-1');
    expect(price?.level).toBe(SupplierPriceLevelValues.LE);
    expect(price?.unitPrice.value).toBe('12.50');
    expect(price?.schemeBuyQty).toBeNull();
  });

  it('reads only the unit asked for, once for many suppliers, leaving out those with no price in it', async () => {
    const { service, repository } = setup([
      { supplierId: 'sup-1' },
      { supplierId: 'sup-2', siteId: 'site-1', unitPrice: 800n },
    ]);
    const prices = await service.findPricesInForceBySupplier('item-1', 'uom-strip', 'site-1', [
      'sup-1',
      'sup-2',
      'sup-3',
    ]);
    expect(repository.findPricesInForceAtSite).toHaveBeenCalledTimes(1);
    expect(repository.findPricesInForceAtSite).toHaveBeenCalledWith(
      'item-1',
      'uom-strip',
      ['sup-1', 'sup-2', 'sup-3'],
      'site-1',
    );
    expect(prices.get('sup-1')?.unitPrice.value).toBe('10.00');
    expect(prices.get('sup-2')?.level).toBe(SupplierPriceLevelValues.SITE);
    expect(prices.has('sup-3')).toBe(false);
  });

  it('reads nothing for no suppliers', async () => {
    const { service, repository } = setup([]);
    await expect(service.findPricesInForceBySupplier('item-1', 'uom-strip', 'site-1', [])).resolves.toEqual(new Map());
    expect(repository.findPricesInForceAtSite).not.toHaveBeenCalled();
  });
});
