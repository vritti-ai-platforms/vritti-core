import 'reflect-metadata';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { AddSupplierItemPriceDto } from '../dto/request/add-supplier-item-price.dto';
import type { ItemSupplierPriceComparisonsRepository } from '../repositories/item-supplier-price-comparisons.repository';
import type {
  PriceInForceRow,
  SupplierItemPricesDomainRepository,
} from '../repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from './supplier-item-prices.service';

const atSite = { siteId: 'site-1', purchasingOrgId: 'po-1' };

function serviceWith(repository: Record<string, unknown>) {
  return new SupplierItemPricesDomainService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    repository as unknown as SupplierItemPricesDomainRepository,
    {} as ItemSupplierPriceComparisonsRepository,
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

  function setup(options: { currencies?: { currencyCode: string; currencyCodes: string[] } } = {}) {
    const create = jest.fn((row: Record<string, unknown>) =>
      Promise.resolve({ id: 'price-new', createdAt: new Date('2026-11-30T00:00:00Z'), ...row }),
    );
    const repository = {
      findPriceContext: jest.fn().mockResolvedValue({ supplierId: 'sup-1', inventoryItemId: 'item-1', uomId: 'strip' }),
      findOrderCurrencies: jest
        .fn()
        .mockResolvedValue(
          'currencies' in options ? options.currencies : { currencyCode: 'INR', currencyCodes: ['INR'] },
        ),
      hasPriceOnOrAfter: jest.fn().mockResolvedValue(false),
      closeOpenPrice: jest.fn(),
      create,
    };
    return { service: serviceWith(repository), repository, create };
  }

  it("adds the purchasing organization's price, delimiting its open one", async () => {
    const { service, repository, create } = setup();
    const response = await service.addPrice(dto, 'po-1');
    expect(repository.findOrderCurrencies).toHaveBeenCalledWith('sup-1', 'po-1');
    expect(repository.closeOpenPrice).toHaveBeenCalledWith('si-1', { purchasingOrgId: 'po-1' }, '2026-12-01');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ purchasingOrganizationId: 'po-1', unitPrice: 1250n, currencyCode: 'INR' }),
    );
    expect(response.message).toBe('Price added successfully.');
    expect(response.data?.purchasingOrganizationId).toBe('po-1');
  });

  it('rejects a supplier not enrolled in the purchasing organization', async () => {
    const { service, create } = setup({ currencies: undefined });
    await expect(service.addPrice(dto, 'po-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Supplier Not Enrolled' }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a currency the purchasing organization does not order from the supplier in', async () => {
    const { service } = setup({ currencies: { currencyCode: 'USD', currencyCodes: ['USD'] } });
    await expect(service.addPrice(dto, 'po-1')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Currency Not Accepted' }),
    });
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

  it("records what the order paid as the order's purchasing organization's price", async () => {
    const { service, repository } = setup({
      unitPrice: 3000n,
      currencyCode: 'INR',
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    await expect(service.recordOrderPrice('si-1', at, order)).resolves.toBe(true);
    expect(repository.resolvePrice).toHaveBeenCalledWith('si-1', at, '2026-11-17');
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ purchasingOrganizationId: 'po-1', unitPrice: 2850n }),
    );
  });

  it('leaves prices alone when the price in force there already says the same', async () => {
    const { service, repository } = setup({
      unitPrice: 2850n,
      currencyCode: 'INR',
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    await expect(service.recordOrderPrice('si-1', at, order)).resolves.toBe(false);
    expect(repository.create).not.toHaveBeenCalled();
  });
});
