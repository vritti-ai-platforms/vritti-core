import { type FigureUnit, itemFigureEntries, storedItemFigures } from './item-figures';

const unit = (id: string, measure: string, baseUomQty: number, uomQty: number): FigureUnit => ({
  id,
  symbol: id,
  measure,
  baseUomQty,
  uomQty,
  baseOffset: null,
});
const units = new Map(
  [
    unit('kg', 'WEIGHT', 1, 1),
    unit('g', 'WEIGHT', 1, 1000),
    unit('oz', 'WEIGHT', 45_359_237, 1_600_000_000),
    unit('cm', 'LENGTH', 1, 100),
  ].map((each) => [each.id, each]),
);
const none = {
  weight: null,
  netWeight: null,
  volume: null,
  length: null,
  width: null,
  height: null,
  weightUomId: null,
  netWeightUomId: null,
  volumeUomId: null,
  sizeUomId: null,
};

describe('storedItemFigures', () => {
  it('keeps each figure in grams, millilitres or millimetres with the unit it was entered in', () => {
    const { figures, errors } = storedItemFigures(
      { weight: 1.2, weightUomId: 'kg', netWeight: 0.5, length: 12.5, width: 8, height: null, sizeUomId: 'cm' },
      units,
    );
    expect(errors).toEqual([]);
    expect(figures).toEqual({
      weight: 1200,
      weightUomId: 'kg',
      netWeight: 0.5,
      netWeightUomId: null,
      length: 125,
      width: 80,
      height: null,
      sizeUomId: 'cm',
    });
  });

  it('shows a figure again as it was entered', () => {
    const { figures } = storedItemFigures({ weight: 1, weightUomId: 'oz', length: 12.5, sizeUomId: 'cm' }, units);
    const entries = itemFigureEntries({ ...none, ...figures }, units);
    expect(entries.weight).toEqual({ value: 1, uomId: 'oz', symbol: 'oz' });
    expect(entries.size).toEqual({ length: 12.5, width: null, height: null, uomId: 'cm', symbol: 'cm' });
    expect(entries.netWeight).toBeNull();
  });

  it('forgets the unit with the figure and leaves what was not entered alone', () => {
    expect(storedItemFigures({ weight: null, weightUomId: 'kg' }, units).figures).toEqual({
      weight: null,
      weightUomId: null,
    });
    expect(storedItemFigures({}, units)).toEqual({ figures: {}, errors: [] });
  });

  it('refuses a unit of another measure, one not found and a unit with no figure', () => {
    const errorsOf = (entered: Parameters<typeof storedItemFigures>[0]) => storedItemFigures(entered, units).errors;
    expect(errorsOf({ weight: 1, weightUomId: 'cm' })).toEqual([
      { field: 'weightUomId', message: 'Pick a unit of weight' },
    ]);
    expect(errorsOf({ volume: 1, volumeUomId: 'gone' })).toEqual([
      { field: 'volumeUomId', message: 'Pick a unit of volume' },
    ]);
    expect(errorsOf({ weightUomId: 'kg' })).toEqual([{ field: 'weight', message: 'Enter the figure with its unit' }]);
  });
});
