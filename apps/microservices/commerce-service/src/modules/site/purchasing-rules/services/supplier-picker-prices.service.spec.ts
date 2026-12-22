import 'reflect-metadata';
import { SupplierItemPriceInForceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-in-force.dto';
import type { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { SupplierPickerPricesService } from './supplier-picker-prices.service';

const price = (value: bigint): SupplierItemPriceInForceDto =>
  SupplierItemPriceInForceDto.from({
    supplierId: 'unused',
    siteId: null,
    mrpId: null,
    mrpRank: 1,
    unitPrice: value,
    currencyCode: 'INR',
    schemeBuyQty: null,
    schemeFreeQty: null,
    validFrom: '2026-01-01',
    uomId: 'uom-strip',
    uomSymbol: 'strip',
  });

const at = { siteId: 'site-1', purchasingOrgId: 'po-1' };

function setup(prices: Map<string, SupplierItemPriceInForceDto>, leadTimes = new Map<string, number | null>()) {
  const findPricesInForceBySupplier = jest.fn().mockResolvedValue(prices);
  const findLeadTimesBySupplier = jest.fn().mockResolvedValue(leadTimes);
  const service = new SupplierPickerPricesService(
    { findPricesInForceBySupplier } as unknown as SupplierItemPricesDomainService,
    { findLeadTimesBySupplier } as unknown as SupplierItemsDomainService,
  );
  return { service, findPricesInForceBySupplier, findLeadTimesBySupplier };
}

const page = (supplierIds: string[]): SelectQueryResult => ({
  options: supplierIds.map((id) => ({ value: id, label: id, additionals: { currencyCode: 'INR' } })),
  hasMore: false,
});

describe('SupplierPickerPricesService.withItemPrice', () => {
  it("gives each supplier its price in the unit and keeps the option's other additionals", async () => {
    const sitePrice = price(900n);
    const { service } = setup(new Map([['sup-1', sitePrice]]));
    const [option] = (await service.withItemPrice(page(['sup-1']), 'item-1', 'uom-strip', at)).options;
    expect(option.additionals).toEqual({ currencyCode: 'INR', itemPrice: sitePrice });
    expect(option.additionals?.itemPrice).toEqual(expect.objectContaining({ uomSymbol: 'strip' }));
  });

  it('gives a supplier with no price in force in the unit a null itemPrice', async () => {
    const { service } = setup(new Map([['sup-1', price(1000n)]]));
    const { options } = await service.withItemPrice(page(['sup-1', 'sup-2']), 'item-1', 'uom-strip', at);
    expect(options[1].additionals).toEqual({ currencyCode: 'INR', itemPrice: null });
  });

  it('prices a whole page of suppliers with one read for the item in the unit', async () => {
    const supplierIds = Array.from({ length: 20 }, (_, index) => `sup-${index}`);
    const { service, findPricesInForceBySupplier } = setup(new Map(supplierIds.map((id) => [id, price(100n)])));
    const { options } = await service.withItemPrice(page(supplierIds), 'item-1', 'uom-strip', at);
    expect(findPricesInForceBySupplier).toHaveBeenCalledTimes(1);
    expect(findPricesInForceBySupplier).toHaveBeenCalledWith('item-1', 'uom-strip', at, supplierIds, undefined);
    expect(options.every((option) => option.additionals?.itemPrice !== null)).toBe(true);
  });

  it('reads the prices on the day asked, e.g. an allocation order date', async () => {
    const { service, findPricesInForceBySupplier } = setup(new Map([['sup-1', price(900n)]]));
    await service.withItemPrice(page(['sup-1']), 'item-1', 'uom-strip', at, '2026-12-01');
    expect(findPricesInForceBySupplier).toHaveBeenCalledWith('item-1', 'uom-strip', at, ['sup-1'], '2026-12-01');
  });
});

describe('SupplierPickerPricesService.withLeadTime', () => {
  it("adds each supplier's lead time for the item, null where it has none", async () => {
    const { service, findLeadTimesBySupplier } = setup(new Map(), new Map([['sup-1', 2]]));
    const result = await service.withLeadTime(page(['sup-1', 'sup-2']), 'item-1', 'uom-strip', at);
    expect(findLeadTimesBySupplier).toHaveBeenCalledWith(['sup-1', 'sup-2'], at, 'item-1', 'uom-strip');
    expect(result.options.map((option) => option.additionals?.leadTimeDays)).toEqual([2, null]);
  });
});
