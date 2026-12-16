import 'reflect-metadata';
import Decimal from '@vritti/api-sdk/decimal';
import { creditsByItem } from './stock-transfer-credits.service';

describe('creditsByItem', () => {
  it('sums each item’s parts at their transfer prices and rounds once per item', () => {
    const credits = creditsByItem([
      { stockTransferItemId: 'sti-1', unitPrice: 333n, unitCost: 300n, quantity: new Decimal('0.5') },
      { stockTransferItemId: 'sti-1', unitPrice: 335n, unitCost: 300n, quantity: new Decimal('0.5') },
      { stockTransferItemId: 'sti-2', unitPrice: null, unitCost: 125n, quantity: new Decimal('0.333') },
    ]);
    expect(credits).toEqual([
      { stockTransferItemId: 'sti-1', stockQty: new Decimal('1'), taxableValue: 334n },
      { stockTransferItemId: 'sti-2', stockQty: new Decimal('0.333'), taxableValue: 42n },
    ]);
  });
});
