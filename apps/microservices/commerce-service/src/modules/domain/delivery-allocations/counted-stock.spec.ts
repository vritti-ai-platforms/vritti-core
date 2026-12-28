import { countedOf, movedPieces, partOf, piecesTogether, restOf } from './counted-stock';

// 10 cheese wheels of 82.537 kg together
const wheels = { quantity: 82.537, packQty: 10 };
const loose = { quantity: 12.5, packQty: null };

describe('counted stock', () => {
  it('counts wheels by the piece and loose stock by its quantity', () => {
    expect(countedOf(wheels).toNumber()).toBe(10);
    expect(countedOf(loose).toNumber()).toBe(12.5);
  });

  it('takes wheels at the weight of the batch and leaves the rest exactly', () => {
    const eight = partOf(wheels, 8, 3);
    expect(eight).toEqual({ quantity: 66.03, packQty: 8 });
    const left = restOf(wheels, eight);
    expect(left).toEqual({ quantity: 16.507, packQty: 2 });
    expect(partOf(left, 2, 3)).toEqual(left);
  });

  it('never takes more than there is', () => {
    expect(partOf(wheels, 12, 3)).toEqual(wheels);
    expect(partOf(loose, 20, 3)).toEqual(loose);
    expect(partOf(wheels, 0, 3)).toEqual({ quantity: 0, packQty: 0 });
  });

  it('moves pieces only for stock counted in them', () => {
    expect(movedPieces(wheels, -1)).toBe(-10);
    expect(movedPieces(loose, 1)).toBeUndefined();
    expect(piecesTogether([wheels, { packQty: 2 }])).toBe(12);
    expect(piecesTogether([loose])).toBeNull();
  });
});
