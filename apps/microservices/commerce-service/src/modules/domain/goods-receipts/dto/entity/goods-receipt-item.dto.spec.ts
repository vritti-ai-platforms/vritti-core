import type { GoodsReceiptItemRow } from '../../repositories/goods-receipt-items.repository';
import { GoodsReceiptItemDto } from './goods-receipt-item.dto';

const row = (overrides: Partial<GoodsReceiptItemRow> = {}): GoodsReceiptItemRow =>
  ({
    id: 'gri-1',
    receivedQty: 10,
    rejectedQuantity: 0,
    uomSymbol: 'strip',
    orderedQty: 10,
    poPrimaryUomQty: 100,
    poFreePrimaryQty: 0,
    poUnitPrice: 3300n,
    poCurrencyCode: 'INR',
    orderedMrp: 5000n,
    orderedMrpCurrencyCode: 'INR',
    lotMrps: ['500'],
    alreadyAcceptedPrimaryQty: 0,
    poCancelledPrimaryQty: 0,
    underDeliveryTolerancePct: 0,
    deliveryCompletion: 'AUTOMATIC',
    earliestExpiryDate: null,
    receivedDate: '2026-12-09',
    createdAt: new Date('2026-12-09T00:00:00Z'),
    ...overrides,
  }) as GoodsReceiptItemRow;

describe('GoodsReceiptItemDto.from', () => {
  it('gives the ordered MRP per primary unit, like a lot MRP, and raises no flag when the lots match it', () => {
    const dto = GoodsReceiptItemDto.from(row(), 'INR');
    expect(dto.orderedMrp).toEqual({ currency: 'INR', value: '5.00' });
    expect(dto.flags).toEqual([]);
  });

  it('flags lots that came at another MRP than ordered', () => {
    const dto = GoodsReceiptItemDto.from(row({ lotMrps: ['500', '400', '400'] }), 'INR');
    expect(dto.flags).toEqual([
      { code: 'MRP_DIFFERS', detail: '2 lots came at another MRP than the INR 50.00 per strip ordered.' },
    ]);
  });

  it('compares nothing when the order names its MRP in another currency than the legal entity', () => {
    const dto = GoodsReceiptItemDto.from(row({ orderedMrpCurrencyCode: 'USD', lotMrps: ['400'] }), 'INR');
    expect(dto.orderedMrp).toBeNull();
    expect(dto.flags).toEqual([]);
  });

  it('says whether the receipt completes the delivery of its order line', () => {
    expect(GoodsReceiptItemDto.from(row(), 'INR').completesDelivery).toBe(true);
    expect(GoodsReceiptItemDto.from(row({ receivedQty: 9 }), 'INR').completesDelivery).toBe(false);
    expect(
      GoodsReceiptItemDto.from(row({ receivedQty: 9, deliveryCompletion: 'COMPLETED' }), 'INR').completesDelivery,
    ).toBe(true);
    expect(
      GoodsReceiptItemDto.from(row({ receivedQty: 9, underDeliveryTolerancePct: 10 }), 'INR').completesDelivery,
    ).toBe(true);
  });
});
