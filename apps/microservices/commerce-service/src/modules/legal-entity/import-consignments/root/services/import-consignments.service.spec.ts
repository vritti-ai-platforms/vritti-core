import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { CustomsDeclarationsDomainService } from '@domain/import-consignments/services/customs-declarations.service';
import type { ImportConsignmentsDomainService } from '@domain/import-consignments/services/import-consignments.service';
import type { ImportWorkingsDomainService } from '@domain/import-consignments/services/import-workings.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { importConsignmentActivitySubject } from '@vritti/commerce-activities';
import { ImportConsignmentStatusValues } from '@/db/schema';
import type { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';
import { ImportConsignmentsService } from './import-consignments.service';

const planned = {
  id: 'c1',
  consignmentNumber: 'IMP-1',
  status: ImportConsignmentStatusValues.PLANNED,
  deliveryTerms: 'FOB',
  deliveryTermsPlace: null,
  transportDocumentNumber: null,
  expectedArrivalDate: '2027-01-10',
  notes: null,
};
const line = { id: 'l1', inventoryItemName: 'Pump', commodityCode: null, originCountryCode: 'DE' };

function setup(consignments: Partial<Record<keyof ImportConsignmentsDomainService, jest.Mock>> = {}) {
  const record = jest.fn();
  const reconcile = jest.fn();
  const done = { success: true, message: 'Done.' };
  const service = new ImportConsignmentsService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    {
      findByIdOrThrow: jest.fn().mockResolvedValue(planned),
      findDeletableOrThrow: jest.fn().mockResolvedValue(planned),
      setStatus: jest.fn().mockResolvedValue(done),
      update: jest.fn().mockResolvedValue(done),
      updateLine: jest.fn().mockResolvedValue(done),
      delete: jest.fn().mockResolvedValue(done),
      ...consignments,
    } as unknown as ImportConsignmentsDomainService,
    { findCurrent: jest.fn().mockResolvedValue({}) } as unknown as CustomsDeclarationsDomainService,
    {} as unknown as ImportWorkingsDomainService,
    { reconcile } as unknown as ImportLandingService,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, reconcile };
}

describe('ImportConsignmentsService', () => {
  it('records a step along the way once, and nothing when it is already there', async () => {
    const { service, record } = setup();
    await service.setStatus({ id: 'c1', status: ImportConsignmentStatusValues.IN_TRANSIT });
    expect(record).toHaveBeenCalledWith(importConsignmentActivitySubject('c1'), {
      action: 'import_consignment.status_changed',
      params: { from: 'PLANNED', to: 'IN_TRANSIT' },
    });
    record.mockClear();
    await service.setStatus({ id: 'c1', status: ImportConsignmentStatusValues.PLANNED });
    expect(record).not.toHaveBeenCalled();
  });

  it('records only the details an edit changed, and nothing for one that changed none', async () => {
    const { service, record } = setup({
      findByIdOrThrow: jest
        .fn()
        .mockResolvedValue({ ...planned, transportDocumentNumber: 'BL-9' })
        .mockResolvedValueOnce(planned),
    });
    const dto = { id: 'c1', deliveryTerms: 'FOB' as const, expectedArrivalDate: '2027-01-10' };
    await service.update({ ...dto, transportDocumentNumber: 'BL-9' });
    expect(record).toHaveBeenCalledWith(importConsignmentActivitySubject('c1'), {
      action: 'import_consignment.changed',
      params: {},
      changes: [{ field: 'transportDocumentNumber', from: null, to: 'BL-9' }],
    });
    const same = setup();
    await same.service.update(dto);
    expect(same.record).not.toHaveBeenCalled();
  });

  it('works the duty out again when goods are corrected and names them in what it records', async () => {
    const { service, record, reconcile } = setup({
      findLineOrThrow: jest
        .fn()
        .mockResolvedValue({ ...line, commodityCode: '84131190' })
        .mockResolvedValueOnce(line),
    });
    await service.updateLine({ consignmentId: 'c1', id: 'l1', commodityCode: '84131190', originCountryCode: 'DE' });
    expect(reconcile).toHaveBeenCalledWith('c1');
    expect(record).toHaveBeenCalledWith(importConsignmentActivitySubject('c1'), {
      action: 'import_consignment.goods_changed',
      params: { goods: { id: 'l1', name: 'Pump' } },
      changes: [{ field: 'commodityCode', from: null, to: '84131190' }],
    });
  });

  it('records a delete before the consignment goes', async () => {
    const order: string[] = [];
    const { service, record } = setup({ delete: jest.fn(async () => order.push('deleted')) });
    record.mockImplementation(async () => order.push('recorded'));
    await service.delete('c1');
    expect(order).toEqual(['recorded', 'deleted']);
  });
});
