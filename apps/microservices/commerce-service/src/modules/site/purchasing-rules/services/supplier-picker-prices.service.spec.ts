import type { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import 'reflect-metadata';
import type { SupplierDeliveryCostsDomainService } from '@domain/supplier-delivery-costs/services/supplier-delivery-costs.service';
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
    contentUomId: null,
    contentUnitPrice: null,
    contentUomSymbol: null,
    currencyCode: 'INR',
    schemeBuyQty: null,
    schemeFreeQty: null,
    scales: [],
    validFrom: '2026-01-01',
    uomId: 'uom-strip',
    uomSymbol: 'strip',
  });

const at = { siteId: 'site-1', purchasingOrgId: 'po-1' };

function setup(
  prices: Map<string, SupplierItemPriceInForceDto>,
  leadTimes = new Map<string, number | null>(),
  lastOrders = new Map<string, SupplierItemPriceInForceDto>(),
) {
  const findPricesInForceBySupplier = jest.fn().mockResolvedValue(prices);
  const findLastOrderPricesBySupplier = jest.fn().mockResolvedValue(lastOrders);
  const findLeadTimesBySupplier = jest.fn().mockResolvedValue(leadTimes);
  const findForPicker = jest.fn().mockResolvedValue(new Map());
  const service = new SupplierPickerPricesService(
    { findPricesInForceBySupplier, findLastOrderPricesBySupplier } as unknown as SupplierItemPricesDomainService,
    { findLeadTimesBySupplier } as unknown as SupplierItemsDomainService,
    { findForPicker } as unknown as SupplierDeliveryCostsDomainService,
    { findRatio: jest.fn().mockResolvedValue(null) } as unknown as ExchangeRatesDomainService,
  );
  return {
    service,
    findPricesInForceBySupplier,
    findLastOrderPricesBySupplier,
    findLeadTimesBySupplier,
    findForPicker,
  };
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
    expect(option.additionals).toEqual({
      currencyCode: 'INR',
      itemPrice: sitePrice,
      itemPriceSource: 'SUPPLIER_ITEM',
      itemPriceNote: null,
      itemDeliveryCost: null,
    });
    expect(option.additionals?.itemPrice).toEqual(expect.objectContaining({ uomSymbol: 'strip' }));
  });

  it('gives a supplier with no price in force in the unit a null itemPrice', async () => {
    const { service } = setup(new Map([['sup-1', price(1000n)]]));
    const { options } = await service.withItemPrice(page(['sup-1', 'sup-2']), 'item-1', 'uom-strip', at);
    expect(options[1].additionals).toEqual({
      currencyCode: 'INR',
      itemPrice: null,
      itemPriceSource: 'SUPPLIER_ITEM',
      itemPriceNote: null,
      itemDeliveryCost: null,
    });
  });

  it('shows what the site last ordered the item at for a supplier with no price in force', async () => {
    const { service, findLastOrderPricesBySupplier } = setup(
      new Map([['sup-1', price(1000n)]]),
      undefined,
      new Map([['sup-2', price(2850n)]]),
    );
    const { options } = await service.withItemPrice(page(['sup-1', 'sup-2']), 'item-1', 'uom-strip', at);
    // Only the supplier without a price in force is looked up
    expect(findLastOrderPricesBySupplier).toHaveBeenCalledWith('item-1', 'uom-strip', at, ['sup-2'], undefined);
    expect(options[0].additionals?.itemPriceSource).toBe('SUPPLIER_ITEM');
    expect(options[1].additionals).toEqual(
      expect.objectContaining({ itemPrice: price(2850n), itemPriceSource: 'LAST_ORDER' }),
    );
  });

  it('leaves one of our own sites to its catalog, whatever supplier price it might have', async () => {
    const { service } = setup(new Map([['sup-1', price(1000n)]]));
    const own = page(['sup-1']);
    own.options[0].additionals = { ...own.options[0].additionals, supplyingSiteId: 'site-medchal' };
    const [option] = (await service.withItemPrice(own, 'item-1', 'uom-strip', at)).options;
    expect(option.additionals).toEqual(
      expect.objectContaining({ itemPrice: null, itemPriceSource: 'CATALOG', itemPriceNote: null }),
    );
  });

  it('prices a whole page of suppliers with one read for the item in the unit', async () => {
    const supplierIds = Array.from({ length: 20 }, (_, index) => `sup-${index}`);
    const { service, findPricesInForceBySupplier } = setup(new Map(supplierIds.map((id) => [id, price(100n)])));
    const { options } = await service.withItemPrice(page(supplierIds), 'item-1', 'uom-strip', at);
    expect(findPricesInForceBySupplier).toHaveBeenCalledTimes(1);
    expect(findPricesInForceBySupplier).toHaveBeenCalledWith(
      'item-1',
      'uom-strip',
      at,
      supplierIds,
      undefined,
      undefined,
    );
    expect(options.every((option) => option.additionals?.itemPrice !== null)).toBe(true);
  });

  it('reads the prices on the day and for the quantity asked, e.g. an allocation order date and quantity', async () => {
    const { service, findPricesInForceBySupplier } = setup(new Map([['sup-1', price(900n)]]));
    await service.withItemPrice(page(['sup-1']), 'item-1', 'uom-strip', at, { onDate: '2026-12-01', quantity: 250 });
    expect(findPricesInForceBySupplier).toHaveBeenCalledWith('item-1', 'uom-strip', at, ['sup-1'], '2026-12-01', 250);
  });
});

describe('SupplierPickerPricesService.withItemPrice delivery costs', () => {
  it('adds what each priced supplier charges for delivery at the quantity asked', async () => {
    const priced = { ...price(900n), quantityUnitPrice: { currency: 'INR', value: '8.50' } };
    const { service, findForPicker } = setup(new Map([['sup-1', priced as SupplierItemPriceInForceDto]]));
    const cost = { lineCost: { currency: 'INR', value: '100.00' } };
    findForPicker.mockResolvedValue(new Map([['sup-1', cost]]));
    const { options } = await service.withItemPrice(page(['sup-1', 'sup-2']), 'item-1', 'uom-strip', at, {
      onDate: '2026-12-01',
      quantity: 250,
    });
    expect(findForPicker).toHaveBeenCalledWith(
      { purchasingOrgId: 'po-1', inventoryItemId: 'item-1', uomId: 'uom-strip', onDate: '2026-12-01', quantity: 250 },
      new Map([['sup-1', { unitPrice: 850n, currencyCode: 'INR' }]]),
      expect.any(Function),
    );
    expect(options.map((option) => option.additionals?.itemDeliveryCost)).toEqual([cost, null]);
  });

  it('works out no delivery costs until a quantity is asked for', async () => {
    const { service, findForPicker } = setup(new Map([['sup-1', price(900n)]]));
    await service.withItemPrice(page(['sup-1']), 'item-1', 'uom-strip', at);
    expect(findForPicker).not.toHaveBeenCalled();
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
