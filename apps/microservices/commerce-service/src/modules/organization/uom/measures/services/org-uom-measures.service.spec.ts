import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { UomMeasuresDomainService } from '@domain/uom/services/uom-measures.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { uomDimensionActivitySubject } from '@vritti/commerce-activities';
import type { OrgUomService } from '../../root/services/org-uom.service';
import { OrgUomMeasuresService } from './org-uom-measures.service';

const hardness = {
  key: 'm1',
  id: 'm1',
  standardCode: null,
  name: 'Hardness',
  mainUnitSymbol: null,
  unitsOn: 0,
  canDelete: true,
};
const shore = { name: 'Shore', symbol: 'Sh', decimals: 0 };

function setup() {
  const record = jest.fn();
  const runInTransaction = jest.fn((run: () => Promise<unknown>) => run());
  const measures = { create: jest.fn().mockResolvedValue({ success: true, message: 'added', data: hardness }) };
  const units = {
    create: jest.fn().mockResolvedValue({ success: true, message: 'added', data: { id: 'u1', ...shore } }),
  };
  const service = new OrgUomMeasuresService(
    { runInTransaction } as unknown as PrimaryDatabaseService,
    measures as unknown as UomMeasuresDomainService,
    units as unknown as OrgUomService,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, runInTransaction, measures, units };
}

describe('OrgUomMeasuresService.create', () => {
  it('adds the measure and its main unit in one transaction', async () => {
    const { service, record, runInTransaction, measures, units } = setup();
    const result = await service.create({ name: 'Hardness', mainUnit: shore });
    expect(runInTransaction).toHaveBeenCalledTimes(1);
    expect(measures.create).toHaveBeenCalledWith({ name: 'Hardness' });
    expect(units.create).toHaveBeenCalledWith({ ...shore, kind: 'MEASURE', measure: 'm1' });
    expect(record).toHaveBeenCalledWith(uomDimensionActivitySubject('m1'), {
      action: 'uom_dimension.added',
      params: {},
    });
    expect(result.data).toEqual({ ...hardness, mainUnitSymbol: 'Sh', unitsOn: 1, canDelete: false });
  });

  it('fails as a whole when its main unit is refused', async () => {
    const { service, units } = setup();
    units.create.mockRejectedValue(new ConflictException({ label: 'Symbol Taken', detail: 'Taken' }));
    await expect(service.create({ name: 'Hardness', mainUnit: shore })).rejects.toThrow(ConflictException);
  });
});
