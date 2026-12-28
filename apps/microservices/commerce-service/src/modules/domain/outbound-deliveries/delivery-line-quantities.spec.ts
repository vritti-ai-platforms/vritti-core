import { orderStockQuantityOf } from './delivery-line-quantities';

describe('orderStockQuantityOf', () => {
  it('counts a wheel as the order says, whatever it weighs', () => {
    const item = { packUomId: 'wheel', orderedStockPerUnit: { uomQty: 10, primaryUomQty: 103 } };
    expect(orderStockQuantityOf(item, 8)).toBe(82.4);
  });

  it('counts anything else by its quantity', () => {
    expect(orderStockQuantityOf({ packUomId: null, orderedStockPerUnit: null }, 66.03)).toBe(66.03);
  });
});
