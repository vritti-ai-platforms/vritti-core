import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { OrgUomModule } from '../uom.module';
import { addHardness, addOwn, maund, NO_SUCH_ID, unitsOf, WEIGHT } from './uom.apis';

const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

const shore = { name: 'Shore', symbol: 'Sh', decimals: 0 };
const ownMeasures = async () =>
  (await org.call('org.uom.measures.list', {})).filter((measure) => measure.standardCode === null);

describe('org.uom.measures.create', () => {
  it('adds a measure with its main unit', async () => {
    const mainUnit = { ...shore, unCode: 'ZZ9', decimals: 2 };

    const reply = await org.call('org.uom.measures.create', { name: 'Hardness', mainUnit });

    expect(reply).toEqual({
      success: true,
      message: 'Measure "Hardness" added, with Shore (Sh) as its main unit.',
      data: {
        key: reply.data.key,
        id: reply.data.key,
        standardCode: null,
        name: 'Hardness',
        mainUnitSymbol: 'Sh',
        unitsOn: 1,
        canDelete: false,
      },
    });
    expect(await unitsOf(org, reply.data.key)).toMatchObject([{ ...mainUnit, isMain: true, isStandard: false }]);
  });

  it('records the measure and its unit', async () => {
    const key = await addHardness(org);

    const activity = await org.activity('uom');

    expect(activity).toHaveLength(2);
    expect(activity).toContainEqual(
      expect.objectContaining({
        action: 'uom_dimension.added',
        subject: expect.objectContaining({ name: 'Hardness' }),
      }),
    );
    expect(activity).toContainEqual(
      expect.objectContaining({
        action: 'uom.added',
        subject: expect.objectContaining({ name: 'Shore (Sh)' }),
        params: { dimension: { id: key, name: 'Hardness' }, baseUnit: null, baseUomQty: 1, uomQty: 1, tookOver: null },
      }),
    );
  });

  it('takes a name and a symbol another organization uses', async () => {
    await addHardness(commerce.newOrganization());

    await addHardness(org);

    expect(await ownMeasures()).toHaveLength(1);
  });

  it('refuses a name the list or the organization has, in any capitals', async () => {
    await addHardness(org);
    const add = (name: string) => org.call('org.uom.measures.create', { name, mainUnit: { ...shore, symbol: 'Sh2' } });

    await expect(add('weight')).toBeRefused({ label: 'Already In The List', field: 'name' });
    await expect(add('HARDNESS')).toBeRefused({ label: 'Duplicate Name', field: 'name' });
  });

  it.each([
    ['the symbol of a listed unit', { symbol: 'kg' }, { label: 'Symbol Taken', field: 'symbol' }],
    ['the code of a listed unit', { unCode: 'KGM' }, { label: 'Code In Use', field: 'unCode' }],
    ['the symbol of another unit', { symbol: 'md' }, { label: 'Symbol In Use', field: 'symbol' }],
  ])('refuses a main unit with %s, and adds no measure', async (_, change, refusal) => {
    await addOwn(org, maund);

    const adding = org.call('org.uom.measures.create', { name: 'Hardness', mainUnit: { ...shore, ...change } });

    await expect(adding).toBeRefused(refusal);
    expect(await ownMeasures()).toEqual([]);
  });

  it('refuses a measure without its main unit', async () => {
    await expect(org.send('org.uom.measures.create', { name: 'Hardness' })).toBeRefused({ status: 400 });
  });
});

describe('org.uom.measures.update', () => {
  it('renames an own measure, and records it only when the name changes', async () => {
    const id = await addHardness(org);

    const reply = await org.call('org.uom.measures.update', { id, name: 'Toughness' });
    await org.call('org.uom.measures.update', { id, name: 'Toughness' });

    expect(reply).toEqual({ success: true, message: 'Measure "Toughness" updated.' });
    expect(await ownMeasures()).toMatchObject([{ name: 'Toughness' }]);
    const changed = (await org.activity('uom')).filter(({ action }) => action === 'uom_dimension.changed');
    expect(changed).toMatchObject([{ changes: [{ field: 'name', from: 'Hardness', to: 'Toughness' }] }]);
  });

  it('takes new capitals for its own name, and refuses a name that is taken', async () => {
    const id = await addHardness(org);
    await org.has.measure({ name: 'Grit' });
    const rename = (name: string) => org.call('org.uom.measures.update', { id, name });

    await rename('HARDNESS');

    await expect(rename('grit')).toBeRefused({ label: 'Duplicate Name', field: 'name' });
    await expect(rename('Weight')).toBeRefused({ label: 'Already In The List', field: 'name' });
    expect(await ownMeasures()).toMatchObject([{ name: 'Grit' }, { name: 'HARDNESS' }]);
  });

  it('refuses a standard measure, and one that is not there', async () => {
    const { id } = await org.has.measure({ name: 'Weight', standardCode: WEIGHT });

    await expect(org.call('org.uom.measures.update', { id, name: 'Mass' })).toBeRefused({ label: 'Standard Measure' });
    await expect(org.call('org.uom.measures.update', { id: NO_SUCH_ID, name: 'Mass' })).toBeRefused({ status: 404 });
  });
});

describe('org.uom.measures.delete', () => {
  it('removes an own measure with nothing measured in it, and records it', async () => {
    const { id } = await org.has.measure({ name: 'Hardness' });

    const reply = await org.call('org.uom.measures.delete', { id });

    expect(reply).toEqual({ success: true, message: 'Measure "Hardness" removed.' });
    expect(await ownMeasures()).toEqual([]);
    expect(await org.activity('uom')).toMatchObject([
      { action: 'uom_dimension.removed', subject: { name: 'Hardness' } },
    ]);
  });

  it('refuses one that holds units, or that a property measures in', async () => {
    const withUnits = await addHardness(org);
    const { id: withProperty } = await org.has.measure({ name: 'Grit' });
    await org.has.numberProperty({ name: 'Sandpaper Grit', measureId: withProperty });

    for (const id of [withUnits, withProperty]) {
      await expect(org.call('org.uom.measures.delete', { id })).toBeRefused({ label: 'Measure In Use' });
    }
  });

  it('refuses a standard measure, and one that is not there', async () => {
    const { id } = await org.has.measure({ name: 'Weight', standardCode: WEIGHT });

    await expect(org.call('org.uom.measures.delete', { id })).toBeRefused({ label: 'Standard Measure' });
    await expect(org.call('org.uom.measures.delete', { id: NO_SUCH_ID })).toBeRefused({ status: 404 });
  });
});

describe('org.uom.measures.findByKey', () => {
  const find = (key: string) => org.call('org.uom.measures.findByKey', { key });

  it('finds a standard measure by its code, before and after the organization has it', async () => {
    expect(await find(WEIGHT)).toMatchObject({ key: WEIGHT, id: null, mainUnitSymbol: 'kg', unitsOn: 0 });

    await addOwn(org, maund);

    const added = await find(WEIGHT);
    expect(added).toMatchObject({ key: WEIGHT, id: expect.any(String), mainUnitSymbol: 'kg', unitsOn: 2 });
    expect(await find(added.id as string)).toEqual(added);
  });

  it('finds an own measure by its id', async () => {
    const key = await addHardness(org);

    expect(await find(key)).toMatchObject({ key, name: 'Hardness', unitsOn: 1, canDelete: false });
  });

  it('refuses a key no measure has', async () => {
    await expect(find('NOPE')).toBeRefused({ status: 404 });
    await expect(find(NO_SUCH_ID)).toBeRefused({ status: 404 });
  });
});

describe('org.uom.measures.list', () => {
  const names = async (search?: string) =>
    (await org.call('org.uom.measures.list', { search })).map((measure) => measure.name);

  it('lists the standard measures, then its own, narrowed by a search', async () => {
    await org.has.measure({ name: 'Radioactivity per Drum' });

    expect((await names()).at(-1)).toBe('Radioactivity per Drum');
    expect(await names(' RADIOACTIVITY PER ')).toEqual(['Radioactivity per Weight', 'Radioactivity per Drum']);
    expect(await names('nothing like it')).toEqual([]);
  });
});
