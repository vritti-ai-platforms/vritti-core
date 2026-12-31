import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { OrgUomModule } from '../uom.module';
import { addOwn, addStandard, maund, NO_SUCH_ID, respule } from './uom.apis';

const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

const changesOf = async () =>
  (await org.activity('uom')).filter(({ action }) => action === 'uom.changed').map(({ changes }) => changes);

describe('org.uom.update', () => {
  it('changes an own unit, and records what changed', async () => {
    const id = await addOwn(org, maund);

    const reply = await org.call('org.uom.update', { id, name: 'Mandi', symbol: 'mnd', decimals: 2, baseUomQty: 37 });

    expect(reply).toEqual({ success: true, message: 'Mandi updated.' });
    expect(await org.call('org.uom.findById', { id })).toMatchObject({
      name: 'Mandi',
      symbol: 'mnd',
      decimals: 2,
      baseUomQty: 37,
    });
    const [changes] = await changesOf();
    expect(changes).toHaveLength(4);
    expect(changes).toContainEqual({ field: 'name', from: 'Maund', to: 'Mandi' });
    expect(changes).toContainEqual({ field: 'baseUomQty', from: 40, to: 37 });
  });

  it('takes the same size written another way as no change', async () => {
    const id = await addOwn(org, maund);

    const reply = await org.call('org.uom.update', { id, uomQty: 2, baseUomQty: 80 });

    expect(reply).toEqual({ success: true, message: 'Maund updated.' });
    expect(await org.call('org.uom.findById', { id })).toMatchObject({ uomQty: 1, baseUomQty: 40 });
    expect(await changesOf()).toEqual([]);
  });

  it("changes a standard unit's decimals, and nothing else of it", async () => {
    const id = await addStandard(org, 'KGM');

    await expect(org.call('org.uom.update', { id, name: 'Kilo' })).toBeRefused({ label: 'Standard Unit' });
    await org.call('org.uom.update', { id, decimals: 2 });

    expect(await org.call('org.uom.findById', { id })).toMatchObject({ name: 'Kilogram', decimals: 2 });
  });

  it('renames a unit whose symbol the list has since taken', async () => {
    const { id } = await org.has.unit({ name: 'Bar', symbol: 'bar' });

    await org.call('org.uom.update', { id, name: 'Soap Bar', symbol: 'bar' });

    expect(await org.call('org.uom.findById', { id })).toMatchObject({ name: 'Soap Bar', symbol: 'bar' });
  });

  it('refuses a new size for a unit an item is stocked in', async () => {
    const id = await addOwn(org, maund);
    await org.has.item({ name: 'Rice', uomId: id });

    const resizing = org.call('org.uom.update', { id, baseUomQty: 37 });

    await expect(resizing).toBeRefused({ label: 'Unit In Use', field: 'baseUomQty' });
  });

  it('refuses fewer decimals than an item needs, naming it', async () => {
    const id = await addOwn(org, maund);
    const box = await addStandard(org, 'XBX');
    const rice = await org.has.item({ name: 'Rice', uomId: id });
    await org.has.itemConversion({ inventoryItemId: rice.id, uomId: box, uomQty: 8, primaryUomQty: 1 });

    const rounding = org.call('org.uom.update', { id, decimals: 2 });

    await expect(rounding).toBeRefused({
      label: 'More Decimals Are In Use',
      detail: 'md needs its decimals for the units of Rice.',
      field: 'decimals',
    });
  });

  it.each([
    ['a name the list has', { name: 'Quintal' }, { label: 'Already In The List', field: 'name' }],
    ['the symbol of a listed unit', { symbol: 'pc' }, { label: 'Symbol Taken', field: 'symbol' }],
    ['the symbol of another unit', { symbol: 'resp' }, { label: 'Symbol In Use', field: 'symbol' }],
    ['the code of a listed unit', { unCode: 'KGM' }, { label: 'Code In Use', field: 'unCode' }],
  ])('refuses %s', async (_, change, refusal) => {
    const id = await addOwn(org, maund);
    await addOwn(org, respule);

    await expect(org.call('org.uom.update', { id, ...change })).toBeRefused(refusal);
    expect(await org.call('org.uom.findById', { id })).toMatchObject({ name: 'Maund', symbol: 'md', unCode: null });
  });

  it('refuses a unit that is not there, or is another organization’s', async () => {
    const theirs = await addOwn(commerce.newOrganization(), maund);

    await expect(org.call('org.uom.update', { id: NO_SUCH_ID, decimals: 1 })).toBeRefused({ status: 404 });
    await expect(org.call('org.uom.update', { id: theirs, decimals: 1 })).toBeRefused({ status: 404 });
  });
});
