import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { Uom } from '@/db/schema';
import type { UomDomainRepository } from '../repositories/uom.repository';
import { UomDomainService } from './uom.service';

beforeAll(() => Logger.overrideLogger(false));

const unit = (overrides: Partial<Uom>): Uom => ({
  id: 'u',
  organizationId: 'org-1',
  dimensionId: 'weight',
  name: 'Unit',
  symbol: 'u',
  baseUnitId: null,
  baseUomQty: 1,
  uomQty: 1,
  allowDecimal: true,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
});

const kg = unit({ id: 'kg', name: 'Kilogram', symbol: 'kg' });
const g = unit({ id: 'g', name: 'Grams', symbol: 'g' });
const mg = unit({ id: 'mg', name: 'Milligram', symbol: 'mg', baseUnitId: 'g', uomQty: 1000, baseUomQty: 1 });
const quintal = unit({ id: 'q', name: 'Quintal', symbol: 'q', baseUnitId: 'kg', uomQty: 1, baseUomQty: 100 });

const weight = { id: 'weight', name: 'Weight', isPhysical: true };
const count = { id: 'count', name: 'Count', isPhysical: false };

function setup(options: {
  units?: Uom[];
  referenced?: string[];
  conversions?: Awaited<ReturnType<UomDomainRepository['findConversionsAmong']>>;
  itemConversions?: Awaited<ReturnType<UomDomainRepository['findItemConversionsOn']>>;
  fractionalItems?: number;
  itemsWithFractionalRecords?: string[];
  wholePrimaryUnits?: Awaited<ReturnType<UomDomainRepository['findWholePrimaryUnits']>>;
}) {
  const units = options.units ?? [kg, g, mg, quintal];
  const byId = new Map(units.map((row) => [row.id, row]));
  const update = jest.fn((id: string, data: Partial<Uom>) => Promise.resolve({ ...byId.get(id), ...data }));
  const create = jest.fn((data: Partial<Uom>) => Promise.resolve(unit({ id: 'new', ...data })));
  const repository = {
    findById: jest.fn((id: string) => Promise.resolve(byId.get(id))),
    findBySymbol: jest.fn().mockResolvedValue(undefined),
    findBaseUnitsOfDimension: jest.fn((dimensionId: string) =>
      Promise.resolve(units.filter((row) => row.dimensionId === dimensionId && row.baseUnitId === null)),
    ),
    findDerivedUnits: jest.fn((baseUnitId: string) =>
      Promise.resolve(units.filter((row) => row.baseUnitId === baseUnitId)),
    ),
    findConversionsAmong: jest.fn().mockResolvedValue(options.conversions ?? []),
    findItemConversionsOn: jest.fn().mockResolvedValue(options.itemConversions ?? []),
    findWholePrimaryUnits: jest.fn().mockResolvedValue(options.wholePrimaryUnits ?? []),
    isReferenced: jest.fn((id: string) => Promise.resolve((options.referenced ?? []).includes(id))),
    countItemsWithFractionalConversions: jest.fn().mockResolvedValue(options.fractionalItems ?? 0),
    transaction: jest.fn((run: () => Promise<unknown>) => run()),
    findItemsWithFractionalRecords: jest.fn().mockResolvedValue(options.itemsWithFractionalRecords ?? []),
    update,
    create,
  } as unknown as UomDomainRepository;
  return { service: new UomDomainService(repository), update, create };
}

describe('UomDomainService physical dimensions', () => {
  it('refuses a second base unit in a physical dimension, naming the base to derive from', async () => {
    const { service, create } = setup({ units: [kg] });
    await expect(
      service.create({ dimensionId: 'weight', name: 'Grams', symbol: 'g', allowDecimal: true }, weight),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'One Base Unit',
        errors: [{ field: 'baseUnitId', message: 'Derive it from kg' }],
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('lets a dimension that is not physical have several base units', async () => {
    const { service, create } = setup({ units: [unit({ id: 'pc', dimensionId: 'count', symbol: 'pc' })] });
    await service.create({ dimensionId: 'count', name: 'Strip', symbol: 'strip', allowDecimal: false }, count);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ baseUomQty: 1, uomQty: 1 }));
  });
});

describe('UomDomainService changes to what a unit means', () => {
  it('refuses a new ratio for a unit already in use', async () => {
    const { service, update } = setup({ referenced: ['q'] });
    await expect(service.update(quintal, { baseUomQty: 50 })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Unit In Use',
        errors: [{ field: 'baseUomQty', message: 'q is in use' }],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('changes the ratio of a unit nothing uses yet, in lowest terms', async () => {
    const { service, update } = setup({});
    await service.update(quintal, { baseUomQty: 500, uomQty: 10 });
    expect(update).toHaveBeenCalledWith('q', expect.objectContaining({ baseUomQty: 50, uomQty: 1 }));
  });

  it('takes the same ratio in other terms as no change, even for a unit in use', async () => {
    const { service, update } = setup({ referenced: ['q'] });
    await service.update(quintal, { baseUomQty: 200, uomQty: 2 });
    expect(update).toHaveBeenCalledWith('q', { name: undefined, symbol: undefined, allowDecimal: undefined });
  });

  it('refuses whole-only for a unit items hold fractions of', async () => {
    const { service, update } = setup({ fractionalItems: 2 });
    await expect(service.update(g, { allowDecimal: false })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Decimals Needed',
        detail: "g is used in fractions by 2 items' conversions.",
        errors: [{ field: 'allowDecimal', message: 'Used in fractions' }],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses whole-only while items stocked in the unit have records in a fraction of it', async () => {
    const { service, update } = setup({ itemsWithFractionalRecords: ['Cable'] });
    await expect(service.update(g, { allowDecimal: false })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Decimals Needed',
        detail: 'g is used in fractions by Cable.',
        errors: [{ field: 'allowDecimal', message: 'Used in fractions' }],
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('leaves the base and ratio unwritten when only the name changes', async () => {
    const { service, update } = setup({ referenced: ['q'] });
    await service.update(quintal, { name: 'Quintals' });
    expect(update).toHaveBeenCalledWith('q', { name: 'Quintals', symbol: undefined, allowDecimal: undefined });
  });
});

describe('UomDomainService joining measures', () => {
  it('makes a base unit derive from another, the units derived from it following at the same sizes', async () => {
    const { service, update } = setup({ referenced: ['g'] });
    await service.joinUnits(await service.planJoin(kg, [{ unit: g, ratio: { uomQty: 1000, baseUomQty: 1 } }]));
    expect(update).toHaveBeenNthCalledWith(1, 'g', { baseUnitId: 'kg', baseUomQty: 1, uomQty: 1000 });
    expect(update).toHaveBeenNthCalledWith(2, 'mg', { baseUnitId: 'kg', baseUomQty: 1, uomQty: 1000000 });
  });

  it("refuses when an item's own conversion between the joined units disagrees", async () => {
    const { service, update } = setup({
      conversions: [{ inventoryItemName: 'Saffron', uomId: 'kg', primaryUomId: 'g', primaryUomQty: 900, uomQty: 1 }],
    });
    await expect(service.planJoin(kg, [{ unit: g, ratio: { uomQty: 1000, baseUomQty: 1 } }])).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Conversions Disagree',
        detail: expect.stringContaining('Saffron (1 kg = 900 g)'),
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('accepts an item conversion that matches the joined units', async () => {
    const { service, update } = setup({
      conversions: [{ inventoryItemName: 'Saffron', uomId: 'kg', primaryUomId: 'g', primaryUomQty: 1000, uomQty: 1 }],
    });
    await service.joinUnits(await service.planJoin(kg, [{ unit: g, ratio: { uomQty: 1000, baseUomQty: 1 } }]));
    expect(update).toHaveBeenCalledWith('g', { baseUnitId: 'kg', baseUomQty: 1, uomQty: 1000 });
  });

  it('checks item conversions between two measures joining the same base at once', async () => {
    const tonne = unit({ id: 't', name: 'Tonne', symbol: 't' });
    const { service } = setup({
      units: [kg, g, tonne],
      conversions: [{ inventoryItemName: 'Rice', uomId: 't', primaryUomId: 'g', primaryUomQty: 900000, uomQty: 1 }],
    });
    await expect(
      service.planJoin(kg, [
        { unit: g, ratio: { uomQty: 1000, baseUomQty: 1 } },
        { unit: tonne, ratio: { uomQty: 1, baseUomQty: 1000 } },
      ]),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ detail: expect.stringContaining('Rice (1 t = 900000 g)') }),
    });
  });

  it('refuses a join whose composed ratio is too large to store', async () => {
    const ug = unit({ id: 'ug', symbol: 'µg', baseUnitId: 'mg2', uomQty: 1000, baseUomQty: 1 });
    const mg2 = unit({ id: 'mg2', symbol: 'mg' });
    const tonne = unit({ id: 't', symbol: 't' });
    const { service } = setup({ units: [tonne, mg2, ug] });
    await expect(
      service.planJoin(tonne, [{ unit: mg2, ratio: { uomQty: 1000000000, baseUomQty: 1 } }]),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Ratio Too Large' }) });
  });

  it('refuses a join while items have their own conversion on a unit that would stop being a base unit', async () => {
    const { service, update } = setup({
      itemConversions: [
        { inventoryItemId: 'rice', inventoryItemName: 'Rice', uomId: 'g', primaryUomQty: 1, uomQty: 250 },
      ],
    });
    await expect(service.planJoin(kg, [{ unit: g, ratio: { uomQty: 1000, baseUomQty: 1 } }])).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Items Convert These Units',
        detail: 'Change Rice to convert kg instead of g first.',
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses giving items counted in whole kg a unit worth a fraction of a kg', async () => {
    const { service } = setup({ wholePrimaryUnits: [{ id: 'kg', itemCount: 3 }] });
    await expect(service.planJoin(kg, [{ unit: g, ratio: { uomQty: 1000, baseUomQty: 1 } }])).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Whole Units Only',
        detail: '1 g would be 0.001 kg, but kg takes no decimals and counts 3 items. Let kg take decimals first.',
      }),
    });
  });
});
