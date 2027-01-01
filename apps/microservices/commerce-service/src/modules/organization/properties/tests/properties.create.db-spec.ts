import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import { addHardness, addStandard, unitsOf, WEIGHT } from '../../uom/tests/uom.apis';
import { OrgUomModule } from '../../uom/uom.module';
import { OrgPropertiesModule } from '../properties.module';
import { netWeight } from './properties.apis';

const commerce = startCommerce(OrgPropertiesModule, OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

describe('org.properties.create with a measure', () => {
  it('adds a standard measure with its main unit, and records the unit', async () => {
    const reply = await org.call('org.properties.create', { ...netWeight, measure: WEIGHT });

    expect(reply.data).toMatchObject({ code: 'net-weight', unitGroup: { name: 'Weight' } });
    expect(await unitsOf(org, WEIGHT)).toMatchObject([{ symbol: 'kg', isMain: true, isStandard: true }]);
    expect(await org.activity('uom')).toMatchObject([
      {
        action: 'uom.added',
        subject: { name: 'Kilogram (kg)' },
        params: { measure: { name: 'Weight' }, baseUnit: null, baseUomQty: 1, uomQty: 1, tookOver: null },
      },
    ]);
  });

  it('uses a standard measure that is already there, and adds nothing', async () => {
    await addStandard(org, 'KGM');
    const [kilogram] = await unitsOf(org, WEIGHT);

    const reply = await org.call('org.properties.create', { ...netWeight, measure: WEIGHT });

    expect(reply.data.unitGroup).toEqual({ id: kilogram.measureId, name: 'Weight' });
    expect(await org.activity('uom')).toHaveLength(1);
  });

  it("takes over the organization's own measure of the same name with its main unit", async () => {
    const own = await org.has.measure({ name: 'weight' });
    const kilo = await org.has.unit({ name: 'Kilogram', symbol: 'kgs', measureId: own.id, decimals: 3 });

    const reply = await org.call('org.properties.create', { ...netWeight, measure: WEIGHT });

    expect(reply.data.unitGroup).toEqual({ id: own.id, name: 'Weight' });
    expect(await unitsOf(org, WEIGHT)).toMatchObject([{ id: kilo.id, symbol: 'kg', isStandard: true }]);
    expect(await org.activity('uom')).toMatchObject([{ params: { tookOver: 'Kilogram (kgs)' } }]);
  });

  it("measures in the organization's own measure", async () => {
    const key = await addHardness(org);

    const reply = await org.call('org.properties.create', { ...netWeight, measure: key });

    expect(reply.data.unitGroup).toEqual({ id: key, name: 'Hardness' });
  });

  it('refuses a measure that is not there', async () => {
    const creating = org.call('org.properties.create', { ...netWeight, measure: 'NOTHING' });

    await expect(creating).toBeRefused({ status: 404 });
  });

  it('adds no measure when the property is refused', async () => {
    const creating = org.call('org.properties.create', { ...netWeight, decimalPlaces: undefined, measure: WEIGHT });

    await expect(creating).toBeRefused({ field: 'decimalPlaces' });
    expect(await unitsOf(org, WEIGHT)).toEqual([]);
  });
});
