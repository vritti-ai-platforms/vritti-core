import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { OrgUomModule } from '../uom.module';
import { addHardness, addOwn, addStandard, FIRST_PAGE, maund, NO_SUCH_ID, WEIGHT } from './uom.apis';

const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

const boxTwin = { name: 'Box', symbol: 'bxs', sameSize: true };

describe('org.uom.findById', () => {
  it('returns a unit with what it is sized in and whether it is used', async () => {
    const id = await addStandard(org, 'GRM');
    expect(await org.call('org.uom.findById', { id })).toMatchObject({ symbol: 'g', baseSymbol: 'kg', isUsed: false });

    await org.has.item({ name: 'Saffron', uomId: id });

    expect(await org.call('org.uom.findById', { id })).toMatchObject({ isUsed: true });
  });

  it('refuses a unit that is not there', async () => {
    await expect(org.call('org.uom.findById', { id: NO_SUCH_ID })).toBeRefused({ status: 404 });
  });
});

describe('org.uom.list', () => {
  it('offers the listed units of a measure nobody added units of', async () => {
    const units = await org.call('org.uom.list', { measure: WEIGHT });

    expect(units.length).toBeGreaterThan(5);
    expect(units.every((unit) => !unit.isOn && unit.id === null)).toBe(true);
  });

  it('shows what is added in its place, and own units last', async () => {
    await addOwn(org, maund);

    const units = await org.call('org.uom.list', { measure: WEIGHT });

    expect(units[0]).toMatchObject({ symbol: 'kg', isOn: true });
    expect(units.at(-1)).toMatchObject({ symbol: 'md', isOn: true });
  });

  it('names the own unit a listed one repeats', async () => {
    await org.has.unit({ name: 'Box', symbol: 'bxs' });

    const units = await org.call('org.uom.list', {});

    expect(units.find((unit) => unit.unCode === 'XBX')).toMatchObject({ isOn: false, ownTwin: boxTwin });
  });

  it('refuses a measure that is not there', async () => {
    await expect(org.call('org.uom.list', { measure: 'NOPE' })).toBeRefused({ status: 404 });
  });
});

describe('org.uom.measureUnitsTable', () => {
  const table = (query: object = {}) =>
    org.call('org.uom.measureUnitsTable', { measure: WEIGHT, ...FIRST_PAGE, ...query });

  it('pages through the units of a measure, own ones last', async () => {
    await addOwn(org, maund);

    const all = await table();
    const firstTwo = await table({ pagination: { limit: 2, offset: 0 } });

    expect(all.count).toBe(all.result.length);
    expect(all.result[0]).toMatchObject({ symbol: 'kg', isOn: true });
    expect(all.result.at(-1)).toMatchObject({ symbol: 'md', isOn: true });
    expect(firstTwo.result).toHaveLength(2);
    expect(firstTwo.count).toBe(all.count);
  });

  it('narrows the units by a search and by whether they are added', async () => {
    await addOwn(org, maund);

    const found = await table({ search: { columnId: 'all', value: 'maun' } });
    const added = await table({
      filters: { panel: [{ field: 'isOn', operator: 'equals', value: 'true' }], context: [] },
    });

    expect(found.result.map((unit) => unit.symbol)).toEqual(['md']);
    expect(added.result.map((unit) => unit.symbol)).toEqual(['kg', 'md']);
  });

  it('shows only its own units for a measure of the organization', async () => {
    const measure = await addHardness(org);

    expect(await table({ measure })).toMatchObject({ result: [{ symbol: 'Sh' }], count: 1 });
  });

  it('refuses a measure that is not there', async () => {
    await expect(table({ measure: 'NOPE' })).toBeRefused({ status: 404 });
  });
});

describe('org.uom.packingUnitsTable', () => {
  it('names the own unit a listed one repeats, only on the listed one', async () => {
    await org.has.unit({ name: 'Box', symbol: 'bxs' });

    const { result } = await org.call('org.uom.packingUnitsTable', FIRST_PAGE);

    expect(result.find((unit) => unit.unCode === 'XBX')).toMatchObject({ isOn: false, ownTwin: boxTwin });
    expect(result.find((unit) => unit.symbol === 'bxs')).toMatchObject({ isOn: true, ownTwin: null });
  });
});
