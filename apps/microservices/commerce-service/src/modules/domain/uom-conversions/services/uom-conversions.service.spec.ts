import 'reflect-metadata';
import type { DisplayUnitRatios } from '@/db/schema';
import type { UomConversionsDomainRepository } from '../repositories/uom-conversions.repository';
import { UomConversionsDomainService } from './uom-conversions.service';

const service = new UomConversionsDomainService({} as UomConversionsDomainRepository);

const tablet = { symbol: 'tab', baseUomQty: 1, uomQty: 1 };
const gram = { symbol: 'g', baseUomQty: 1, uomQty: 1 };

const noPacks = { throughConversion: null, cascadeUnits: false, packs: [] };

const primary: DisplayUnitRatios = { conversion: null, displayUom: tablet, primaryUom: tablet, ...noPacks };

const strip: DisplayUnitRatios = {
  conversion: { primaryUomQty: 10, uomQty: 1 },
  displayUom: { symbol: 'strip', baseUomQty: 1, uomQty: 1 },
  primaryUom: tablet,
  ...noPacks,
};

const boxPacks = [
  { symbol: 'box', primaryUomQty: 100, uomQty: 1 },
  { symbol: 'strip', primaryUomQty: 10, uomQty: 1 },
  { symbol: 'pouch', primaryUomQty: 15, uomQty: 1 },
];

const box = (cascadeUnits: boolean): DisplayUnitRatios => ({
  conversion: { primaryUomQty: 100, uomQty: 1 },
  throughConversion: null,
  displayUom: { symbol: 'box', baseUomQty: 1, uomQty: 1 },
  primaryUom: tablet,
  cascadeUnits,
  packs: cascadeUnits ? boxPacks : [],
});

const kilogram: DisplayUnitRatios = {
  conversion: null,
  displayUom: { symbol: 'kg', baseUomQty: 1000, uomQty: 1 },
  primaryUom: gram,
  ...noPacks,
};

describe('UomConversionsDomainService.toDisplayUomQuantity', () => {
  it('splits tablets into whole strips and the tablets left over', () => {
    expect(service.toDisplayUomQuantity(2344, strip)).toEqual({
      primaryUomQty: 2344,
      displayUomQty: 234.4,
      wholeDisplayUomQty: 234,
      remainderPrimaryUomQty: 4,
      displayUomSymbol: 'strip',
      primaryUomSymbol: 'tab',
      isPack: true,
      breakdown: [
        { qty: 234, symbol: 'strip' },
        { qty: 4, symbol: 'tab' },
      ],
    });
  });

  it('keeps the display packs and the tablets left over when the item does not cascade its units', () => {
    expect(service.toDisplayUomQuantity(14235, box(false)).breakdown).toEqual([
      { qty: 142, symbol: 'box' },
      { qty: 35, symbol: 'tab' },
    ]);
  });

  it('breaks the rest down through every smaller pack that fits evenly when the item cascades its units', () => {
    expect(service.toDisplayUomQuantity(14235, box(true)).breakdown).toEqual([
      { qty: 142, symbol: 'box' },
      { qty: 3, symbol: 'strip' },
      { qty: 5, symbol: 'tab' },
    ]);
  });

  it('leaves out zero shares and splits a negative quantity toward zero', () => {
    expect(service.toDisplayUomQuantity(14200, box(true)).breakdown).toEqual([{ qty: 142, symbol: 'box' }]);
    expect(service.toDisplayUomQuantity(-125, box(true)).breakdown).toEqual([
      { qty: -1, symbol: 'box' },
      { qty: -2, symbol: 'strip' },
      { qty: -5, symbol: 'tab' },
    ]);
  });

  it('leaves a quantity unchanged when the item displays in its primary unit', () => {
    expect(service.toDisplayUomQuantity(2344, primary)).toMatchObject({
      displayUomQty: 2344,
      wholeDisplayUomQty: 2344,
      remainderPrimaryUomQty: 0,
    });
  });

  it("converts through the family's base unit when the display unit is a derived one", () => {
    expect(service.toDisplayUomQuantity(12500, kilogram)).toEqual({
      primaryUomQty: 12500,
      displayUomQty: 12.5,
      wholeDisplayUomQty: 12,
      remainderPrimaryUomQty: 500,
      displayUomSymbol: 'kg',
      primaryUomSymbol: 'g',
      isPack: false,
      breakdown: [],
    });
  });

  it('splits a negative quantity toward zero', () => {
    expect(service.toDisplayUomQuantity(-25, strip)).toMatchObject({
      displayUomQty: -2.5,
      wholeDisplayUomQty: -2,
      remainderPrimaryUomQty: -5,
    });
  });

  it('converts every named quantity of an item and leaves a missing one null', () => {
    const display = service.toDisplayUomQuantities({ onHand: 25, maxStock: null }, strip);
    expect(display.onHand?.wholeDisplayUomQty).toBe(2);
    expect(display.maxStock).toBeNull();
  });

  it("prefers the per-item conversion over the units' family ratios", () => {
    const box = { ...kilogram, conversion: { primaryUomQty: 100, uomQty: 1 } };
    expect(service.toDisplayUomQuantity(250, box).wholeDisplayUomQty).toBe(2);
  });
});

describe('UomConversionsDomainService.findUnitRatios', () => {
  const uomRow = (name: string, baseUomQty: number, uomQty: number, baseUnitId: string | null = null) => ({
    name,
    symbol: name,
    baseUomQty,
    uomQty,
    measureId: 'dim',
    baseUnitId,
    baseOffset: null,
    decimals: 3,
  });
  const repository = {
    findInventoryItemConversions: jest
      .fn()
      .mockResolvedValue([{ inventoryItemId: 'item', uomId: 'strip', primaryUomQty: 10, uomQty: 1 }]),
    findUoms: jest.fn().mockResolvedValue(
      new Map([
        ['g', uomRow('g', 1, 1)],
        ['kg', uomRow('kg', 1000, 1, 'g')],
        ['strip', uomRow('strip', 1, 1)],
      ]),
    ),
  } as unknown as UomConversionsDomainRepository;

  it('gives the primary unit 1 = 1, a conversion its own pair, and a family unit its ratio through the base', async () => {
    const ratios = await new UomConversionsDomainService(repository).findUnitRatios('item', 'g', ['g', 'strip', 'kg']);
    expect(ratios).toEqual([
      { uomId: 'g', name: 'g', symbol: 'g', decimals: 3, primaryUomQty: 1, uomQty: 1, isPack: false },
      { uomId: 'strip', name: 'strip', symbol: 'strip', decimals: 3, primaryUomQty: 10, uomQty: 1, isPack: true },
      { uomId: 'kg', name: 'kg', symbol: 'kg', decimals: 3, primaryUomQty: 1000, uomQty: 1, isPack: false },
    ]);
  });
});

describe('UomConversionsDomainService units through an item conversion', () => {
  const weightUnit = (name: string, baseUomQty: number, uomQty: number, baseUnitId: string | null) => ({
    name,
    symbol: name,
    baseUomQty,
    uomQty,
    measureId: 'weight',
    baseUnitId,
    baseOffset: null,
    decimals: 3,
  });
  const units = new Map([
    ['jar', { ...weightUnit('jar', 1, 1, null), measureId: 'count', decimals: 0 }],
    ['kg', weightUnit('kg', 1, 1, null)],
    ['g', weightUnit('g', 1, 1000, 'kg')],
    ['q', weightUnit('q', 100, 1, 'kg')],
  ]);
  const repository = {
    findInventoryItemPrimaryUomIds: jest.fn().mockResolvedValue(new Map([['ghee', 'jar']])),
    findInventoryItemConversions: jest
      .fn()
      .mockResolvedValue([{ inventoryItemId: 'ghee', uomId: 'kg', primaryUomQty: 2, uomQty: 1 }]),
    findUoms: jest.fn().mockResolvedValue(units),
  } as unknown as UomConversionsDomainRepository;
  const ghee = new UomConversionsDomainService(repository);

  it("converts a unit of the converted unit's group through the item's conversion", async () => {
    const factors = await ghee.resolveFactors([{ inventoryItemId: 'ghee', uomId: 'q' }]);
    expect(factors.get('ghee', 'q')?.toNumber()).toBe(200);
  });

  it('leaves out a unit that would be a fraction of a whole-only stock unit', async () => {
    const factors = await ghee.resolveFactors([{ inventoryItemId: 'ghee', uomId: 'g' }]);
    expect(factors.get('ghee', 'g')).toBeUndefined();
    const ratios = await ghee.findUnitRatios('ghee', 'jar', ['jar', 'kg', 'q', 'g']);
    expect(ratios.map((ratio) => [ratio.uomId, ratio.primaryUomQty, ratio.uomQty, ratio.isPack])).toEqual([
      ['jar', 1, 1, false],
      ['kg', 2, 1, true],
      ['q', 200, 1, true],
    ]);
  });

  it("leaves out a unit of the stock unit's own group that is a fraction of a whole-only stock unit", async () => {
    const service = new UomConversionsDomainService({
      findInventoryItemConversions: jest.fn().mockResolvedValue([]),
      findUoms: jest.fn().mockResolvedValue(
        new Map([
          ['kg', { ...weightUnit('kg', 1, 1, null), decimals: 0 }],
          ['g', weightUnit('g', 1, 1000, 'kg')],
          ['q', weightUnit('q', 100, 1, 'kg')],
        ]),
      ),
    } as unknown as UomConversionsDomainRepository);
    const ratios = await service.findUnitRatios('rice', 'kg', ['kg', 'g', 'q']);
    expect(ratios.map((ratio) => ratio.uomId)).toEqual(['kg', 'q']);
  });

  it('displays in a unit reached through the conversion', () => {
    const quintals: DisplayUnitRatios = {
      conversion: null,
      throughConversion: { primaryUomQty: 2, uomQty: 1, viaBaseUomQty: 1, viaUomQty: 1 },
      displayUom: { symbol: 'q', baseUomQty: 100, uomQty: 1 },
      primaryUom: { symbol: 'jar', baseUomQty: 1, uomQty: 1 },
      cascadeUnits: false,
      packs: [],
    };
    expect(ghee.toDisplayUomQuantity(450, quintals)).toMatchObject({ displayUomQty: 2.25, wholeDisplayUomQty: 2 });
  });
});
