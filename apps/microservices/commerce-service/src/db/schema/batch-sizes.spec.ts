import {
  batchSizeDifference,
  contentOfQuantity,
  isBatchSizeAllowed,
  quantityOfPieces,
  sameBatchSize,
  stockUnitsPerPiece,
} from './batch-sizes';

const usualWheel = { uomQty: 4, primaryUomQty: 33 };
const batch = { uomQty: 10, primaryUomQty: 82.537 };
const milkFat = { uomQty: 38, primaryUomQty: 1000 };

describe('batch sizes', () => {
  it('sizes a piece from the whole batch', () => {
    expect(stockUnitsPerPiece(batch).toString()).toBe('8.2537');
  });

  it('measures the difference from the usual size either way', () => {
    expect(batchSizeDifference({ uomQty: 1, primaryUomQty: 9 }, { uomQty: 1, primaryUomQty: 10 }).toString()).toBe(
      '10',
    );
    expect(batchSizeDifference({ uomQty: 1, primaryUomQty: 11 }, { uomQty: 1, primaryUomQty: 10 }).toString()).toBe(
      '10',
    );
  });

  it('takes a batch at the allowed difference and refuses one past it', () => {
    const usual = { uomQty: 1, primaryUomQty: 10 };
    expect(isBatchSizeAllowed({ uomQty: 1, primaryUomQty: 11 }, usual, 10)).toBe(true);
    expect(isBatchSizeAllowed({ uomQty: 1, primaryUomQty: 11.001 }, usual, 10)).toBe(false);
    expect(isBatchSizeAllowed({ uomQty: 1, primaryUomQty: 20 }, usual, null)).toBe(true);
    expect(isBatchSizeAllowed(batch, usualWheel, 1)).toBe(true);
  });

  it('knows the same size measured on another number of pieces', () => {
    expect(sameBatchSize(batch, { uomQty: 20, primaryUomQty: 165.074 })).toBe(true);
    expect(sameBatchSize(batch, { uomQty: 10, primaryUomQty: 82.538 })).toBe(false);
  });

  it('gives the last pieces whatever quantity is left', () => {
    const held = { quantity: 82.537, pieces: 10 };
    expect(quantityOfPieces(8, batch, 3, held).toString()).toBe('66.03');
    // Eight wheels weighed 66.019 kg when picked, not the 66.03 the batch's size gives
    expect(quantityOfPieces(2, batch, 3, { quantity: 16.518, pieces: 2 }).toString()).toBe('16.518');
  });

  it('never takes more than is held', () => {
    expect(quantityOfPieces(1, batch, 3, { quantity: 8, pieces: 2 }).toString()).toBe('8');
  });

  it('empties a batch taken one piece at a time', () => {
    const size = { uomQty: 3, primaryUomQty: 10 };
    let quantity = quantityOfPieces(3, size, 3);
    for (let pieces = 3; pieces > 0; pieces -= 1) {
      quantity = quantity.minus(quantityOfPieces(1, size, 3, { quantity, pieces }));
    }
    expect(quantity.toString()).toBe('0');
  });

  it('works out the fat in milk', () => {
    expect(contentOfQuantity(1000, milkFat, 3).times(800).toString()).toBe('30400');
  });
});
