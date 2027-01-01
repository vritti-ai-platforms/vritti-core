import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { OrgUomModule } from '../uom.module';
import { addHardness, addOwn, addStandard, maund, NO_SUCH_ID, unitsOf, WEIGHT } from './uom.apis';

const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

const measure = (key: string) => org.call('org.uom.measures.findByKey', { key });

describe('org.uom.delete', () => {
  it('removes a unit, and records it', async () => {
    const id = await addStandard(org, 'GRM');

    const reply = await org.call('org.uom.delete', { id });

    expect(reply).toMatchObject({ message: 'Gram removed.', data: { unCode: 'GRM', id: null, isOn: false } });
    expect(await unitsOf(org, WEIGHT)).toMatchObject([{ symbol: 'kg' }]);
    expect((await org.activity('uom')).at(-1)).toMatchObject({ action: 'uom.removed', subject: { name: 'Gram (g)' } });
  });

  it('returns nothing of an own unit, as it is gone', async () => {
    const id = await addOwn(org, maund);

    expect(await org.call('org.uom.delete', { id })).toEqual({ success: true, message: 'Maund removed.', data: null });
  });

  it('removes a standard measure with its last unit', async () => {
    const id = await addStandard(org, 'KGM');

    await org.call('org.uom.delete', { id });

    expect(await measure(WEIGHT)).toMatchObject({ id: null, unitsOn: 0 });
  });

  it('keeps a standard measure a property measures in', async () => {
    const id = await addStandard(org, 'KGM');
    const { id: measureId } = await measure(WEIGHT);
    await org.has.numberProperty({ name: 'Net Weight', measureId: measureId as string });

    await org.call('org.uom.delete', { id });

    expect(await measure(WEIGHT)).toMatchObject({ id: measureId, unitsOn: 0 });
  });

  it('keeps an own measure when its last unit goes', async () => {
    const key = await addHardness(org);
    const [shore] = await unitsOf(org, key);

    await org.call('org.uom.delete', { id: shore.id as string });

    expect(await measure(key)).toMatchObject({ name: 'Hardness', unitsOn: 0, canDelete: true });
  });

  it('refuses a unit others are sized in, naming them', async () => {
    await addStandard(org, 'GRM');
    const [kilogram] = await unitsOf(org, WEIGHT);

    await expect(org.call('org.uom.delete', { id: kilogram.id as string })).toBeRefused({
      label: 'Other Units Need It',
      detail: "g are sized in kg, so it can't be removed.",
    });
    expect(await unitsOf(org, WEIGHT)).toHaveLength(2);
  });

  it('refuses a unit an item is stocked in', async () => {
    const id = await addStandard(org, 'KGM');
    await org.has.item({ name: 'Rice', uomId: id });

    await expect(org.call('org.uom.delete', { id })).toBeRefused({ label: 'Unit In Use' });
  });

  it('refuses a unit that is not there, or is another organization’s', async () => {
    const theirs = await addOwn(commerce.newOrganization(), maund);

    await expect(org.call('org.uom.delete', { id: NO_SUCH_ID })).toBeRefused({ status: 404 });
    await expect(org.call('org.uom.delete', { id: theirs })).toBeRefused({ status: 404 });
  });
});
