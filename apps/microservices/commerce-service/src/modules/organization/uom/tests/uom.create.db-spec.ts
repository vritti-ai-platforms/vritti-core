import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { OrgUomModule } from '../uom.module';
import { addHardness, addOwn, addStandard, maund, respule, unitsOf, WEIGHT } from './uom.apis';

const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

describe('org.uom.createFromList', () => {
  it('adds the unit with the main unit it is sized in', async () => {
    const reply = await org.call('org.uom.createFromList', { unCode: 'GRM' });

    expect(reply).toMatchObject({ success: true, message: 'Gram added.', data: { symbol: 'g', baseSymbol: 'kg' } });
    expect(await unitsOf(org, WEIGHT)).toMatchObject([
      { symbol: 'kg', isMain: true, isStandard: true },
      { symbol: 'g', baseSymbol: 'kg', uomQty: 1000, baseUomQty: 1, isStandard: true },
    ]);
  });

  it('records every unit it added', async () => {
    await addStandard(org, 'GRM');

    expect(await org.activity('uom')).toMatchObject([
      { action: 'uom.added', subject: { name: 'Kilogram (kg)' }, params: { baseUnit: null, tookOver: null } },
      {
        action: 'uom.added',
        subject: { name: 'Gram (g)' },
        params: { measure: { name: 'Weight' }, baseUnit: { name: 'Kilogram (kg)' }, uomQty: 1000, baseUomQty: 1 },
        actor: { type: 'USER', id: org.userId },
      },
    ]);
  });

  it('returns a unit that is already there, and records nothing', async () => {
    const id = await addStandard(org, 'KGM');

    const reply = await org.call('org.uom.createFromList', { unCode: 'KGM' });

    expect(reply.data.id).toBe(id);
    expect(await unitsOf(org, WEIGHT)).toHaveLength(1);
    expect(await org.activity('uom')).toHaveLength(1);
  });

  it('sizes a dozen in pieces, among the packing units', async () => {
    await addStandard(org, 'DZN');

    expect(await unitsOf(org)).toMatchObject([
      { unCode: 'H87', isMain: true, measureId: null },
      { unCode: 'DZN', isMain: false, measureId: null, uomQty: 1, baseUomQty: 12 },
    ]);
  });

  it("takes over the organization's own unit of the same size, keeping its id", async () => {
    const own = await org.has.unit({ name: 'Box', symbol: 'bxs' });

    const reply = await org.call('org.uom.createFromList', { unCode: 'XBX' });

    expect(reply.data).toMatchObject({ id: own.id, symbol: 'box', isStandard: true });
    expect(await unitsOf(org)).toHaveLength(1);
    expect(await org.activity('uom')).toMatchObject([{ params: { tookOver: 'Box (bxs)' } }]);
  });

  it("takes over the organization's own measure of the same name with its main unit", async () => {
    const own = await org.has.measure({ name: 'weight' });
    const kilogram = await org.has.unit({ name: 'Kilogram', symbol: 'kg', measureId: own.id, decimals: 3 });

    await addStandard(org, 'GRM');

    expect(await unitsOf(org, WEIGHT)).toMatchObject([
      { id: kilogram.id, isStandard: true, measureId: own.id },
      { symbol: 'g', baseUnitId: kilogram.id },
    ]);
  });

  it("takes over the organization's own piece when a dozen is counted in it", async () => {
    const own = await org.has.unit({ name: 'Piece', symbol: 'piece' });

    await addStandard(org, 'DZN');

    expect(await unitsOf(org)).toMatchObject([
      { id: own.id, unCode: 'H87', isStandard: true },
      { unCode: 'DZN', baseUnitId: own.id },
    ]);
  });

  it('refuses a code the list does not have', async () => {
    await expect(org.call('org.uom.createFromList', { unCode: 'ZZZ' })).toBeRefused({ status: 404 });
  });

  it("refuses one the organization's own unit repeats in another size", async () => {
    await addStandard(org, 'KGM');
    const [kilogram] = await unitsOf(org, WEIGHT);
    const own = { name: 'Quintal', symbol: 'qtl', measureId: kilogram.measureId, baseUnitId: kilogram.id };
    await org.has.unit({ ...own, uomQty: 1, baseUomQty: 112 });

    const adding = org.call('org.uom.createFromList', { unCode: 'DTN' });

    await expect(adding).toBeRefused({ status: 409, label: 'Your Unit Has Another Size' });
  });

  it('refuses one whose symbol another unit has', async () => {
    await org.has.unit({ name: 'Grain bag', symbol: 'g' });

    const adding = org.call('org.uom.createFromList', { unCode: 'GRM' });

    await expect(adding).toBeRefused({ label: 'Symbol In Use', field: 'symbol' });
    expect(await unitsOf(org, WEIGHT)).toEqual([]);
  });

  it("refuses one whose measure the organization's own counts in another unit", async () => {
    const own = await org.has.measure({ name: 'Weight' });
    await org.has.unit({ name: 'Stone', symbol: 'st', measureId: own.id });

    const adding = org.call('org.uom.createFromList', { unCode: 'GRM' });

    await expect(adding).toBeRefused({ label: 'Your Measure Counts Differently' });
  });
});

describe("org.uom.createInMeasure and createPackingUnit, a unit of the organization's own", () => {
  it('sizes it in the main unit, which is added too', async () => {
    const reply = await org.call('org.uom.createInMeasure', { ...maund, unCode: 'ZZ9' });

    expect(reply).toMatchObject({ message: 'Maund (md) added.', data: { unCode: 'ZZ9', isStandard: false } });
    expect(await unitsOf(org, WEIGHT)).toMatchObject([
      { symbol: 'kg' },
      { symbol: 'md', baseSymbol: 'kg', uomQty: 1, baseUomQty: 40 },
    ]);
    expect(await org.activity('uom')).toMatchObject([
      { action: 'uom.added', subject: { name: 'Kilogram (kg)' } },
      { action: 'uom.added', subject: { name: 'Maund (md)' } },
    ]);
  });

  it("takes over the organization's own measure of the same name with its main unit", async () => {
    const own = await org.has.measure({ name: 'weight' });
    const kilogram = await org.has.unit({ name: 'Kilogram', symbol: 'kgs', measureId: own.id, decimals: 3 });

    const reply = await org.call('org.uom.createInMeasure', maund);

    expect(reply.data).toMatchObject({ measureId: own.id, baseUnitId: kilogram.id, baseSymbol: 'kg' });
    expect(await org.activity('uom')).toMatchObject([
      { subject: { name: 'Kilogram (kg)' }, params: { tookOver: 'Kilogram (kgs)' } },
      { subject: { name: 'Maund (md)' }, params: { tookOver: null } },
    ]);
  });

  it("refuses one whose measure the organization's own counts in another unit", async () => {
    const own = await org.has.measure({ name: 'Weight' });
    await org.has.unit({ name: 'Stone', symbol: 'st', measureId: own.id });

    const adding = org.call('org.uom.createInMeasure', maund);

    await expect(adding).toBeRefused({ label: 'Your Measure Counts Differently' });
  });

  it('refuses one whose main unit has the symbol of another unit', async () => {
    await org.has.unit({ name: 'Keg', symbol: 'kg' });

    const adding = org.call('org.uom.createInMeasure', maund);

    await expect(adding).toBeRefused({ label: 'Symbol In Use' });
    expect(await unitsOf(org, WEIGHT)).toEqual([]);
  });

  it('keeps its size in the lowest terms', async () => {
    const reply = await org.call('org.uom.createInMeasure', { ...maund, uomQty: 10, baseUomQty: 400 });

    expect(reply.data).toMatchObject({ uomQty: 1, baseUomQty: 40 });
  });

  it('sizes it in the main unit of an own measure', async () => {
    const measure = await addHardness(org);
    const kiloshore = { ...maund, measure, name: 'Kiloshore', symbol: 'kSh', baseUomQty: 1000 };

    const reply = await org.call('org.uom.createInMeasure', kiloshore);

    expect(reply.data).toMatchObject({ baseSymbol: 'Sh', baseUomQty: 1000 });
  });

  it('makes the first unit of an own measure its main unit, which takes no size', async () => {
    const { id } = await org.has.measure({ name: 'Hardness' });
    const mohs = { measure: id, name: 'Mohs', symbol: 'Mo', decimals: 0 } as const;

    const withSize = org.call('org.uom.createInMeasure', { ...mohs, uomQty: 1, baseUomQty: 5 });
    await expect(withSize).toBeRefused({ status: 422, field: 'baseUomQty' });
    const reply = await org.call('org.uom.createInMeasure', mohs);

    expect(reply.data).toMatchObject({ isMain: true, baseUnitId: null });
  });

  it('adds a packing unit with no size, or as a number of another one', async () => {
    const pieceId = await addStandard(org, 'H87');
    const score = { ...respule, name: 'Score', symbol: 'score' };

    const plain = await org.call('org.uom.createPackingUnit', respule);
    const sized = await org.call('org.uom.createPackingUnit', {
      ...score,
      size: { baseUnitId: pieceId, uomQty: 1, baseUomQty: 20 },
    });

    expect(plain.data).toMatchObject({ measureId: null, baseUnitId: null });
    expect(sized.data).toMatchObject({ baseUnitId: pieceId, baseUomQty: 20 });
  });

  it('takes a name listed in another measure, and a symbol only capitals tell apart', async () => {
    await addOwn(org, { ...respule, name: 'Bar', symbol: 'soap bar' });
    await addOwn(org, { ...respule, name: 'Tin', symbol: 'KG' });

    expect((await unitsOf(org)).map((unit) => unit.symbol)).toEqual(['soap bar', 'KG']);
  });

  it('takes a second name for the size of a listed unit', async () => {
    const reply = await org.call('org.uom.createInMeasure', { ...maund, name: 'Kilo', symbol: 'kilo', baseUomQty: 1 });

    expect(reply.data).toMatchObject({ symbol: 'kilo', isStandard: false });
  });

  it.each([
    ['a name the list has', { name: 'quintal' }, { label: 'Already In The List', field: 'name' }],
    ['the symbol of a listed unit', { symbol: 'bar' }, { label: 'Symbol Taken', field: 'symbol' }],
    ['the code of a listed unit', { unCode: 'KGM' }, { label: 'Code In Use', field: 'unCode' }],
    ['no size', { baseUomQty: undefined }, { status: 422, field: 'baseUomQty' }],
    ['a measure that is not there', { measure: 'NOPE' }, { status: 404 }],
  ])('refuses %s, and adds nothing', async (_, change, refusal) => {
    await expect(org.call('org.uom.createInMeasure', { ...maund, ...change })).toBeRefused(refusal);
    expect(await unitsOf(org, WEIGHT)).toEqual([]);
  });

  it('refuses a symbol another unit has', async () => {
    await addOwn(org, maund);

    const adding = org.call('org.uom.createInMeasure', { ...maund, name: 'Mandi' });

    await expect(adding).toBeRefused({ label: 'Symbol In Use', field: 'symbol' });
  });

  it('refuses a packing unit sized in one that is itself sized in another', async () => {
    const baseUnitId = await addStandard(org, 'DZN');

    const adding = org.call('org.uom.createPackingUnit', {
      ...respule,
      size: { baseUnitId, uomQty: 1, baseUomQty: 4 },
    });

    await expect(adding).toBeRefused({ status: 422, field: 'baseUnitId' });
  });
});

describe('org.uom.createPackingUnit with what a packing unit does not take', () => {
  it.each([
    ['a measure', { ...respule, measure: WEIGHT }],
    ['more decimals than a unit has', { ...respule, decimals: 4 }],
    ['half a size', { ...respule, size: { uomQty: 1 } }],
  ])('refuses %s', async (_, payload) => {
    await expect(org.send('org.uom.createPackingUnit', payload)).toBeRefused({ status: 400 });
  });
});
