import type { TableState } from '@vritti/api-sdk/data-table';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import { standardUnitsOf, type Uom, type UomMeasure } from '@/db/schema';
import type { UnitTableRow, UomDomainRepository } from '../repositories/uom.repository';
import type { UomMeasuresDomainRepository } from '../repositories/uom-measures.repository';
import { UomDomainService } from './uom.service';
import { UomMeasuresDomainService } from './uom-measures.service';

// An organization's units and measures held in memory, read and written through the real services
function setup() {
  const units: Uom[] = [];
  const measures: UomMeasure[] = [];
  const used = new Set<string>();
  const id = (list: unknown[], prefix: string) =>
    `00000000-0000-7000-8000-${prefix}${String(list.length + 1).padStart(11, '0')}`;
  const clean = (values: object) =>
    Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
  const baseSymbolOf = (unit: Uom) => units.find((row) => row.id === unit.baseUnitId)?.symbol ?? null;

  const repository = {
    create: jest.fn(async (values: Partial<Uom>) => {
      const unit = {
        id: id(units, 'a'),
        measureId: null,
        baseUnitId: null,
        unCode: null,
        baseOffset: null,
        isStandard: false,
        ...clean(values),
      } as Uom;
      units.push(unit);
      return unit;
    }),
    update: jest.fn(async (unitId: string, values: Partial<Uom>) => {
      const index = units.findIndex((unit) => unit.id === unitId);
      units[index] = { ...units[index], ...clean(values) } as Uom;
      return units[index];
    }),
    delete: jest.fn(async (unitId: string) => {
      units.splice(
        units.findIndex((unit) => unit.id === unitId),
        1,
      );
    }),
    findById: jest.fn(async (unitId: string) => units.find((unit) => unit.id === unitId)),
    findStandard: jest.fn(async (unCode: string) => units.find((unit) => unit.isStandard && unit.unCode === unCode)),
    findBySymbol: jest.fn(async (symbol: string) => units.find((unit) => unit.symbol === symbol)),
    findMainUnitOf: jest.fn(async (measureId: string) =>
      units.find((unit) => unit.measureId === measureId && unit.baseUnitId === null),
    ),
    findAllOf: jest.fn(async (measureId: string | null) => units.filter((unit) => unit.measureId === measureId)),
    unitTableSource: jest.fn(() => ({ name: sql`name`.as('name'), isMain: sql`is_main`.as('is_main') })),
    findForTable: jest.fn(
      async (): Promise<{ result: Partial<UnitTableRow>[]; count: number }> => ({
        result: [],
        count: 0,
      }),
    ),
    findOwnOf: jest.fn(async (measureId: string | null) =>
      units.filter((unit) => !unit.isStandard && unit.measureId === measureId),
    ),
    findWithUse: jest.fn(async (filter: { id?: string; measureId?: string | null }) =>
      units
        .filter((unit) => (filter.id === undefined ? unit.measureId === filter.measureId : unit.id === filter.id))
        .map((unit) => ({ unit, baseSymbol: baseSymbolOf(unit), isUsed: used.has(unit.id) })),
    ),
    findDerivedSymbols: jest.fn(async (unitId: string) =>
      units.filter((unit) => unit.baseUnitId === unitId).map((unit) => unit.symbol),
    ),
    isReferenced: jest.fn(async (unitId: string) => used.has(unitId)),
    findPlacesOverDecimals: jest.fn(async (): Promise<string[]> => []),
    findItemsNeedingDecimals: jest.fn(async (): Promise<string[]> => []),
  };

  const measuresRepository = {
    create: jest.fn(async (values: Partial<UomMeasure>) => {
      const measure = { id: id(measures, 'b'), standardCode: null, ...values } as UomMeasure;
      measures.push(measure);
      return measure;
    }),
    update: jest.fn(async (measureId: string, values: Partial<UomMeasure>) => {
      const index = measures.findIndex((measure) => measure.id === measureId);
      measures[index] = { ...measures[index], ...values } as UomMeasure;
      return measures[index];
    }),
    delete: jest.fn(async (measureId: string) => {
      measures.splice(
        measures.findIndex((measure) => measure.id === measureId),
        1,
      );
    }),
    findById: jest.fn(async (measureId: string) => measures.find((measure) => measure.id === measureId)),
    findByStandardCode: jest.fn(async (code: string) => measures.find((measure) => measure.standardCode === code)),
    findByName: jest.fn(async (name: string) =>
      measures.find((measure) => measure.name.toLowerCase() === name.toLowerCase()),
    ),
    isReferenced: jest.fn(async (measureId: string) => units.some((unit) => unit.measureId === measureId)),
  };

  const unitsRepository = repository as unknown as UomDomainRepository;
  const measuresService = new UomMeasuresDomainService(
    measuresRepository as unknown as UomMeasuresDomainRepository,
    unitsRepository,
  );
  const service = new UomDomainService(unitsRepository, measuresService);
  return { service, measuresService, repository, units, measures, used };
}

const symbols = (units: Uom[]) => units.map((unit) => unit.symbol);

describe('UomDomainService.turnOn', () => {
  it('adds the main unit and the measure with the first unit that needs them', async () => {
    const { service, units, measures } = setup();
    const turnedOn = await service.turnOn('GRM');
    expect(turnedOn.map((entry) => entry.unit.symbol)).toEqual(['kg', 'g']);
    expect(measures.map((measure) => measure.standardCode)).toEqual(['WEIGHT']);
    expect(units[1]).toMatchObject({ baseUnitId: units[0].id, uomQty: 1000, baseUomQty: 1, isStandard: true });
  });

  it('changes nothing when the unit is already on', async () => {
    const { service, units } = setup();
    await service.turnOn('KGM');
    expect(await service.turnOn('KGM')).toEqual([]);
    expect(units).toHaveLength(1);
  });

  it('sizes a dozen in pieces, with no measure', async () => {
    const { service, units, measures } = setup();
    await service.turnOn('DZN');
    expect(units.map(({ unCode, measureId, baseUomQty }) => ({ unCode, measureId, baseUomQty }))).toEqual([
      { unCode: 'H87', measureId: null, baseUomQty: 1 },
      { unCode: 'DZN', measureId: null, baseUomQty: 12 },
    ]);
    expect(measures).toEqual([]);
  });

  it('refuses a unit the list does not have', async () => {
    await expect(setup().service.turnOn('ZZZ')).rejects.toThrow(NotFoundException);
  });

  it('takes over an own packing unit of the same name, keeping its row', async () => {
    const { service, repository, units } = setup();
    const own = await repository.create({ name: 'Box', symbol: 'bx', baseUomQty: 1, uomQty: 1, decimals: 0 });
    const [entry] = await service.turnOn('XBX');
    expect(entry.unit.id).toBe(own.id);
    expect(entry.tookOver).toEqual({ name: 'Box', symbol: 'bx' });
    expect(units).toHaveLength(1);
    expect(units[0].isStandard).toBe(true);
  });

  it('refuses to take over an own unit of another size', async () => {
    const { service, repository, units, measures } = setup();
    await service.turnOn('KGM');
    await repository.create({
      name: 'Quintal',
      symbol: 'qtl',
      measureId: measures[0].id,
      baseUnitId: units[0].id,
      baseUomQty: 112,
      uomQty: 1,
      decimals: 3,
    });
    await expect(service.turnOn('DTN')).rejects.toThrow(ConflictException);
    expect(units[1]).toMatchObject({ isStandard: false, baseUomQty: 112 });
  });
});

describe('UomDomainService.create', () => {
  const maund = { name: 'Maund', symbol: 'md', uomQty: 10, baseUomQty: 400, decimals: 3 };

  it('sizes an own weight in kilograms, turning the kilogram on, in its lowest terms', async () => {
    const { service, units } = setup();
    const { created, turnedOn } = await service.create({ ...maund, measure: 'WEIGHT' });
    expect(symbols(turnedOn.map((entry) => entry.unit))).toEqual(['kg']);
    expect(created).toMatchObject({ baseUnitId: units[0].id, uomQty: 1, baseUomQty: 40 });
  });

  it('refuses a unit the list already has', async () => {
    const { service, units } = setup();
    await expect(service.create({ ...maund, measure: 'WEIGHT', name: 'Quintal', symbol: 'qtl' })).rejects.toThrow(
      ConflictException,
    );
    expect(units).toEqual([]);
  });

  it('refuses the document code of a listed unit', async () => {
    await expect(setup().service.create({ ...maund, measure: 'WEIGHT', unCode: 'KGM' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses a symbol another unit has', async () => {
    const { service, repository } = setup();
    await repository.create({ name: 'Mandi', symbol: 'md', baseUomQty: 1, uomQty: 1, decimals: 0 });
    await expect(service.create({ ...maund, measure: 'WEIGHT' })).rejects.toThrow(ConflictException);
  });

  it('refuses a sized unit without its size', async () => {
    await expect(
      setup().service.create({ measure: 'WEIGHT', name: 'Maund', symbol: 'md', decimals: 3 }),
    ).rejects.toThrow(ValidationException);
  });

  it('makes the first unit of an own measure its main unit, and sizes the next in it', async () => {
    const { service, measuresService } = setup();
    const { data } = await measuresService.create({ name: 'Hardness' });
    const first = await service.create({ measure: data.key, name: 'Shore', symbol: 'Sh', decimals: 0 });
    const second = await service.create({
      measure: data.key,
      name: 'Kiloshore',
      symbol: 'kSh',
      uomQty: 1,
      baseUomQty: 1000,
      decimals: 0,
    });
    expect(first.created.baseUnitId).toBeNull();
    expect(second.created).toMatchObject({ baseUnitId: first.created.id, baseUomQty: 1000 });
  });

  it('refuses a packing unit sized in one that is itself sized in another', async () => {
    const { service, units } = setup();
    await service.turnOn('DZN');
    const dozen = units[1];
    await expect(
      service.create({
        name: 'Crate of dozens',
        symbol: 'cdz',
        baseUnitId: dozen.id,
        uomQty: 1,
        baseUomQty: 4,
        decimals: 0,
      }),
    ).rejects.toThrow(ValidationException);
  });
});

describe('UomDomainService.update', () => {
  it("changes a standard unit's decimals and nothing else", async () => {
    const { service, units } = setup();
    await service.turnOn('KGM');
    await expect(service.update(units[0], { name: 'Kilo' })).rejects.toThrow(ConflictException);
    await service.update(units[0], { decimals: 2 });
    expect(units[0]).toMatchObject({ name: 'Kilogram', decimals: 2 });
  });

  it('refuses fewer decimals than recorded quantities need, naming where', async () => {
    const { service, repository, units } = setup();
    await service.turnOn('KGM');
    repository.findPlacesOverDecimals.mockResolvedValue(['stock on hand']);
    await expect(service.update(units[0], { decimals: 0 })).rejects.toMatchObject({
      response: expect.objectContaining({ detail: 'kg needs its decimals for quantities in stock on hand.' }),
    });
    expect(units[0].decimals).toBe(3);
  });

  it("refuses a used unit's new size but takes the same size written another way", async () => {
    const { service, units, used } = setup();
    const { created } = await service.create({
      measure: 'WEIGHT',
      name: 'Maund',
      symbol: 'md',
      uomQty: 1,
      baseUomQty: 40,
      decimals: 3,
    });
    used.add(created.id);
    await expect(service.update(created, { baseUomQty: 37 })).rejects.toThrow(ConflictException);
    await service.update(created, { uomQty: 2, baseUomQty: 80 });
    expect(units[1]).toMatchObject({ uomQty: 1, baseUomQty: 40 });
  });

  it('refuses renaming an own unit into a listed one', async () => {
    const { service } = setup();
    const { created } = await service.create({
      measure: 'WEIGHT',
      name: 'Maund',
      symbol: 'md',
      uomQty: 1,
      baseUomQty: 100,
      decimals: 3,
    });
    await expect(service.update(created, { name: 'Quintal' })).rejects.toThrow(ConflictException);
  });
});

describe('UomDomainService.delete', () => {
  it('refuses to turn off a unit others are sized in, or one in use', async () => {
    const { service, units, used } = setup();
    await service.turnOn('GRM');
    await expect(service.delete(units[0])).rejects.toThrow(ConflictException);
    used.add(units[1].id);
    await expect(service.delete(units[1])).rejects.toThrow(ConflictException);
    expect(units).toHaveLength(2);
  });

  it('removes the measure with its last unit', async () => {
    const { service, units, measures } = setup();
    await service.turnOn('GRM');
    await service.delete(units[1]);
    expect(measures).toHaveLength(1);
    await service.delete(units[0]);
    expect(measures).toEqual([]);
  });
});

describe('UomDomainService.list', () => {
  it('lists a measure nobody turned on as switches that are off', async () => {
    const { service } = setup();
    const weights = await service.list('WEIGHT');
    expect(weights.length).toBeGreaterThan(5);
    expect(weights.every((unit) => !unit.isOn && unit.id === null)).toBe(true);
  });

  it('shows an own unit beside the listed one it repeats, and whether it is the same size', async () => {
    const { service, repository, units, measures } = setup();
    await service.turnOn('KGM');
    const own = { name: 'Quintal', symbol: 'qtl', measureId: measures[0].id, baseUnitId: units[0].id, uomQty: 1 };
    await repository.create({ ...own, baseUomQty: 100, decimals: 3 });
    const listed = (await service.list('WEIGHT')).find((unit) => unit.unCode === 'DTN');
    expect(listed?.ownTwin).toMatchObject({ symbol: 'qtl', sameSize: true });
  });
});

describe('UomDomainService units tables', () => {
  const state: TableState = {
    filters: { panel: [], context: [] },
    sort: [],
    search: null,
    columnOrder: [],
    columnVisibility: {},
    pagination: { limit: 20, offset: 0 },
  } as unknown as TableState;

  it('reads no organization units for a measure nobody turned on', async () => {
    const { service, repository } = setup();
    await service.findMeasureUnitsForTable('WEIGHT', state);
    expect(repository.unitTableSource).toHaveBeenCalledWith(standardUnitsOf('WEIGHT'), undefined);
    expect(repository.findAllOf).not.toHaveBeenCalled();
  });

  it('lists the packing units apart from any measure', async () => {
    const { service, repository } = setup();
    await service.findPackingUnitsForTable(state);
    expect(repository.unitTableSource).toHaveBeenCalledWith(standardUnitsOf(null), null);
  });

  it('names the own unit a listed one repeats only while the listed one is off', async () => {
    const { service, repository } = setup();
    await repository.create({ name: 'Piece', symbol: 'pc', baseUomQty: 1, uomQty: 1, decimals: 0 });
    repository.findForTable.mockResolvedValue({
      result: [
        { id: null, unCode: 'H87', isOn: false },
        { id: 'own', unCode: null, isOn: true },
      ],
      count: 2,
    });
    const { result, count } = await service.findPackingUnitsForTable(state);
    expect(count).toBe(2);
    expect(result[0].ownTwin).toMatchObject({ symbol: 'pc', sameSize: true });
    expect(result[1].ownTwin).toBeNull();
  });
});

describe('UomMeasuresDomainService', () => {
  it('refuses an own measure the list or the organization already has', async () => {
    const { measuresService } = setup();
    await expect(measuresService.create({ name: 'weight' })).rejects.toThrow(ConflictException);
    await measuresService.create({ name: 'Hardness' });
    await expect(measuresService.create({ name: 'HARDNESS' })).rejects.toThrow(ConflictException);
  });

  it('keeps a standard measure from being renamed or deleted', async () => {
    const { service, measuresService, measures } = setup();
    await service.turnOn('KGM');
    await expect(measuresService.update(measures[0].id, { name: 'Mass' })).rejects.toThrow(ConflictException);
    await expect(measuresService.delete(measures[0].id)).rejects.toThrow(ConflictException);
  });
});
