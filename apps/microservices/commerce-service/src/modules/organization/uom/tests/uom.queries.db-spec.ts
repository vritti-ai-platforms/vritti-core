import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { OrgUomModule } from '../uom.module';
import { addHardness, addOwn, addStandard, FIRST_PAGE, maund, WEIGHT } from './uom.apis';

const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

// What each API asks of the database. Raise a number only when the query is needed
describe('Units and measures, in database queries', () => {
  it('adds a standard unit with its main unit', async () => {
    const cost = await org.costOf('org.uom.createFromList', { unCode: 'GRM' });

    expect(cost).toEqual({ statements: 7, trips: 10 });
  });

  it('adds a standard unit whose main unit is there', async () => {
    await addStandard(org, 'KGM');

    const cost = await org.costOf('org.uom.createFromList', { unCode: 'GRM' });

    expect(cost).toEqual({ statements: 5, trips: 8 });
  });

  it('adds an own unit', async () => {
    await addStandard(org, 'KGM');

    expect(await org.costOf('org.uom.createInMeasure', maund)).toEqual({ statements: 5, trips: 8 });
  });

  it('renames a unit, and saves one unchanged', async () => {
    const id = await addOwn(org, maund);

    const rename = await org.costOf('org.uom.update', { id, name: 'Mandi', symbol: 'mnd' });
    const unchanged = await org.costOf('org.uom.update', { id, name: 'Mandi' });

    expect(rename).toEqual({ statements: 6, trips: 9 });
    expect(unchanged).toEqual({ statements: 1, trips: 1 });
  });

  it('removes a unit', async () => {
    const id = await addOwn(org, maund);

    expect(await org.costOf('org.uom.delete', { id })).toEqual({ statements: 5, trips: 8 });
  });

  it('reads units', async () => {
    const id = await addOwn(org, maund);

    expect(await org.costOf('org.uom.findById', { id })).toEqual({ statements: 1, trips: 1 });
    expect(await org.costOf('org.uom.listMeasureUnits', { measure: WEIGHT })).toEqual({ statements: 2, trips: 2 });
    expect(await org.costOf('org.uom.measureUnitsTable', { measure: WEIGHT, ...FIRST_PAGE })).toEqual({
      statements: 4,
      trips: 4,
    });
    expect(await org.costOf('org.uom.packingUnitsTable', FIRST_PAGE)).toEqual({ statements: 3, trips: 3 });
  });

  it('adds, renames, finds, lists and removes a measure', async () => {
    const mainUnit = { name: 'Shore', symbol: 'Sh', decimals: 0 };
    const add = await org.costOf('org.uom.measures.create', { name: 'Hardness', mainUnit });
    const other = commerce.newOrganization();
    const id = await addHardness(other);
    const { id: empty } = await other.has.measure({ name: 'Grit' });

    expect(add).toEqual({ statements: 7, trips: 10 });
    expect(await other.costOf('org.uom.measures.update', { id, name: 'Toughness' })).toEqual({
      statements: 5,
      trips: 8,
    });
    expect(await other.costOf('org.uom.measures.findByKey', { key: id })).toEqual({ statements: 1, trips: 1 });
    expect(await other.costOf('org.uom.measures.list', {})).toEqual({ statements: 1, trips: 1 });
    expect(await other.costOf('org.uom.measures.delete', { id: empty })).toEqual({ statements: 4, trips: 7 });
  });
});
