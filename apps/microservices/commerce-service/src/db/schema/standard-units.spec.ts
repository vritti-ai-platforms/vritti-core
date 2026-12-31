import {
  figureUnitsIn,
  findStandardUnit,
  mainStandardUnitOf,
  STANDARD_MEASURES,
  STANDARD_PACKING_UNITS,
  type StandardUnit,
  standardTwinOf,
  standardUnitsOf,
} from './standard-units';

const unitOf = (unCode: string): StandardUnit => {
  const unit = findStandardUnit(unCode);
  if (!unit) throw new Error(`${unCode} is not listed`);
  return unit;
};

describe('the standard unit list', () => {
  const units = [...STANDARD_MEASURES.flatMap((measure) => measure.units), ...STANDARD_PACKING_UNITS];

  it('gives every unit a symbol of its own', () => {
    expect(new Set(units.map((unit) => unit.symbol)).size).toBe(units.length);
  });

  it('gives every unit a code of its own', () => {
    expect(new Set(units.map((unit) => unit.unCode)).size).toBe(units.length);
  });

  it('gives every unit a symbol of its own, short enough to store', () => {
    expect(new Set(units.map((unit) => unit.symbol)).size).toBe(units.length);
    expect(units.filter((unit) => unit.symbol.length > 10 || unit.name.length > 50)).toEqual([]);
  });

  it('gives every measure a code and a name of its own', () => {
    expect(new Set(STANDARD_MEASURES.map((measure) => measure.code)).size).toBe(STANDARD_MEASURES.length);
    expect(new Set(STANDARD_MEASURES.map((measure) => measure.name.toLowerCase())).size).toBe(STANDARD_MEASURES.length);
  });

  it('sizes every unit in whole numbers held exactly, with at most 3 decimals', () => {
    const wrong = units.filter(
      (unit) =>
        ![unit.uomQty, unit.baseUomQty].every((side) => Number.isSafeInteger(side) && side > 0) ||
        ![0, 1, 2, 3].includes(unit.decimals),
    );
    expect(wrong).toEqual([]);
  });

  it('starts every measure with its main unit, sized 1 to 1', () => {
    const mains = STANDARD_MEASURES.map((measure) => measure.units[0]);
    expect(mains.every((unit) => unit.isMain && unit.uomQty === 1 && unit.baseUomQty === 1)).toBe(true);
  });

  it('sizes every unit in a main unit, never in itself or another sized one', () => {
    const sized = units.filter((unit) => !unit.isMain);
    expect(sized.filter((unit) => !mainStandardUnitOf(unit)?.isMain)).toEqual([]);
    expect(unitOf('H87').isMain).toBe(true);
  });

  it('counts weight in kilograms, volume in litres and length in metres', () => {
    expect(['WEIGHT', 'VOLUME', 'LENGTH'].map((code) => standardUnitsOf(code)[0].symbol)).toEqual(['kg', 'l', 'm']);
  });

  it('has a month of 30 days and a year of 365', () => {
    const [month, year, day] = ['MON', 'ANN', 'DAY'].map(unitOf);
    const inDays = (unit: StandardUnit) => (unit.baseUomQty * day.uomQty) / (unit.uomQty * day.baseUomQty);
    expect([inDays(month), inDays(year)]).toEqual([30, 365]);
  });
});

describe('mainStandardUnitOf', () => {
  it('sizes a gram in the kilogram and a dozen in the piece, and a main unit in nothing', () => {
    expect(mainStandardUnitOf(unitOf('GRM'))?.unCode).toBe('KGM');
    expect(mainStandardUnitOf(unitOf('DZN'))?.unCode).toBe('H87');
    expect(mainStandardUnitOf(unitOf('KGM'))).toBeUndefined();
  });
});

describe('standardTwinOf', () => {
  it('knows an entered unit by its name or its symbol, whatever the capitals', () => {
    const weights = standardUnitsOf('WEIGHT');
    expect(standardTwinOf(weights, { name: 'quintal', symbol: 'qtl' })?.unCode).toBe('DTN');
    expect(standardTwinOf(weights, { name: 'Kilo', symbol: 'KG' })?.unCode).toBe('KGM');
    expect(standardTwinOf(weights, { name: 'Maund', symbol: 'md' })).toBeUndefined();
  });

  it('tells mW from MW, and does not guess between them', () => {
    const power = standardUnitsOf('POWER');
    expect(standardTwinOf(power, { name: 'Big', symbol: 'MW' })?.name).toBe('Megawatt');
    expect(standardTwinOf(power, { name: 'Small', symbol: 'mW' })?.name).toBe('Milliwatt');
    expect(standardTwinOf(power, { name: 'Either', symbol: 'mw' })).toBeUndefined();
  });
});

describe('figureUnitsIn', () => {
  it('counts the grams in a kilogram, a gram and a quintal', () => {
    expect(['KGM', 'GRM', 'DTN'].map((code) => figureUnitsIn(unitOf(code)).toNumber())).toEqual([1000, 1, 100_000]);
  });
});
