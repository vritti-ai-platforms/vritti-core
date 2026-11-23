import 'reflect-metadata';
import {
  SupplierItemPriceInForceDto,
  SupplierPriceLevelValues,
} from '@domain/supplier-item-prices/dto/entity/supplier-item-price-in-force.dto';
import type { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { SupplierPickerPricesService } from './supplier-picker-prices.service';

const price = (value: bigint, siteId: string | null = null): SupplierItemPriceInForceDto =>
  SupplierItemPriceInForceDto.from({
    supplierId: 'unused',
    siteId,
    unitPrice: value,
    currencyCode: 'INR',
    schemeBuyQty: null,
    schemeFreeQty: null,
    validFrom: '2026-01-01',
    uomId: 'uom-strip',
    uomSymbol: 'strip',
  });

function setup(prices: Map<string, SupplierItemPriceInForceDto>) {
  const findPricesInForceBySupplier = jest.fn().mockResolvedValue(prices);
  const service = new SupplierPickerPricesService({
    findPricesInForceBySupplier,
  } as unknown as SupplierItemPricesDomainService);
  return { service, findPricesInForceBySupplier };
}

const page = (supplierIds: string[]): SelectQueryResult => ({
  options: supplierIds.map((id) => ({ value: id, label: id, additionals: { currencyCode: 'INR' } })),
  hasMore: false,
});

describe('SupplierPickerPricesService.withItemPrice', () => {
  it("gives each supplier its price in the unit and keeps the option's other additionals", async () => {
    const sitePrice = price(900n, 'site-1');
    const { service } = setup(new Map([['sup-1', sitePrice]]));
    const [option] = (await service.withItemPrice(page(['sup-1']), 'item-1', 'uom-strip', 'site-1')).options;
    expect(option.additionals).toEqual({ currencyCode: 'INR', itemPrice: sitePrice });
    expect(option.additionals?.itemPrice).toEqual(
      expect.objectContaining({ level: SupplierPriceLevelValues.SITE, uomSymbol: 'strip' }),
    );
  });

  it('gives a supplier with no price in force in the unit a null itemPrice', async () => {
    const { service } = setup(new Map([['sup-1', price(1000n)]]));
    const { options } = await service.withItemPrice(page(['sup-1', 'sup-2']), 'item-1', 'uom-strip', 'site-1');
    expect(options[1].additionals).toEqual({ currencyCode: 'INR', itemPrice: null });
  });

  it('prices a whole page of suppliers with one read for the item in the unit', async () => {
    const supplierIds = Array.from({ length: 20 }, (_, index) => `sup-${index}`);
    const { service, findPricesInForceBySupplier } = setup(new Map(supplierIds.map((id) => [id, price(100n)])));
    const { options } = await service.withItemPrice(page(supplierIds), 'item-1', 'uom-strip', 'site-1');
    expect(findPricesInForceBySupplier).toHaveBeenCalledTimes(1);
    expect(findPricesInForceBySupplier).toHaveBeenCalledWith('item-1', 'uom-strip', 'site-1', supplierIds);
    expect(options.every((option) => option.additionals?.itemPrice !== null)).toBe(true);
  });
});
