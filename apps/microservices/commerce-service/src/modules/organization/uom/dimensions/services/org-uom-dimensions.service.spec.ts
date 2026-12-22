import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { UomDomainService } from '@domain/uom/services/uom.service';
import type { UomDimensionsDomainService } from '@domain/uom-dimensions/services/uom-dimensions.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { uomDimensionActivitySubject } from '@vritti/commerce-activities';
import { OrgUomDimensionsService } from './org-uom-dimensions.service';

const g = { id: 'g', name: 'Gram', symbol: 'g' };
const kg = { id: 'kg', name: 'Kilogram', symbol: 'kg' };
const tonne = { id: 't', name: 'Tonne', symbol: 't' };

function setup(bases: { id: string; name: string; symbol: string }[], isPhysical = false) {
  const recordUomDimension = jest.fn();
  const update = jest.fn().mockResolvedValue({ success: true, message: 'Dimension "Weight" updated successfully.' });
  const joinUnits = jest.fn();
  const planJoin = jest.fn((base: unknown, joins: unknown[]) => Promise.resolve({ base, moves: joins }));
  const service = new OrgUomDimensionsService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    {
      findById: jest
        .fn()
        .mockResolvedValue({ id: 'weight', code: 'weight', name: 'Weight', description: null, isPhysical }),
      update,
    } as unknown as UomDimensionsDomainService,
    {
      findBaseUnitsOfDimension: jest.fn().mockResolvedValue(bases),
      planJoin,
      joinUnits,
    } as unknown as UomDomainService,
    { record: recordUomDimension } as unknown as ActivitiesDomainService,
  );
  return { service, update, planJoin, joinUnits, recordUomDimension };
}

describe('OrgUomDimensionsService marking a dimension physical', () => {
  it('marks it straight away when it has one base unit', async () => {
    const { service, update, joinUnits } = setup([kg]);
    await service.update({ id: 'weight', isPhysical: true });
    expect(joinUnits).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith('weight', { isPhysical: true });
  });

  it('asks which unit is the base when it has several', async () => {
    const { service, update } = setup([g, kg]);
    await expect(service.update({ id: 'weight', isPhysical: true })).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Pick The Base Unit',
        detail: 'Weight has 2 base units (g, kg). Pick the one the others derive from.',
      }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('asks for the size of every other base unit', async () => {
    const { service } = setup([g, kg, tonne]);
    await expect(
      service.update({
        id: 'weight',
        isPhysical: true,
        baseUnitId: 'kg',
        conversions: [{ uomId: 'g', uomQty: 1000, baseUomQty: 1 }],
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Sizes Missing', detail: 'Give the size of t in kg.' }),
    });
  });

  it('marks it and makes the other base units derive from the picked one, checking first', async () => {
    const { service, update, planJoin, joinUnits, recordUomDimension } = setup([g, kg]);
    await service.update({
      id: 'weight',
      isPhysical: true,
      baseUnitId: 'kg',
      conversions: [{ uomId: 'g', uomQty: 1000, baseUomQty: 1 }],
    });
    const ratio = { uomId: 'g', uomQty: 1000, baseUomQty: 1 };
    expect(planJoin).toHaveBeenCalledWith(kg, [{ unit: g, ratio }]);
    expect(joinUnits).toHaveBeenCalledWith({ base: kg, moves: [{ unit: g, ratio }] });
    expect(update).toHaveBeenCalledWith('weight', { isPhysical: true });
    expect(planJoin.mock.invocationCallOrder[0]).toBeLessThan(update.mock.invocationCallOrder[0]);
    expect(recordUomDimension).toHaveBeenCalledTimes(1);
    expect(recordUomDimension).toHaveBeenCalledWith(uomDimensionActivitySubject('weight'), {
      action: 'uom_dimension.made_physical',
      params: {
        baseUnit: { id: 'kg', name: 'Kilogram (kg)' },
        joinedUnits: [{ id: 'g', name: 'Gram (g)', baseUomQty: 1, uomQty: 1000 }],
      },
    });
  });

  it('turns physical off without touching the units', async () => {
    const { service, joinUnits, update, recordUomDimension } = setup([kg], true);
    await service.update({ id: 'weight', isPhysical: false });
    expect(joinUnits).not.toHaveBeenCalled();
    expect(recordUomDimension).toHaveBeenCalledWith(uomDimensionActivitySubject('weight'), {
      action: 'uom_dimension.changed',
      params: {},
      changes: [{ field: 'isPhysical', from: true, to: false }],
    });
    expect(update).toHaveBeenCalledWith('weight', { isPhysical: false });
  });
});
