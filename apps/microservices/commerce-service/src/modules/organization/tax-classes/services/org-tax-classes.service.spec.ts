import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxClassesDomainService } from '@domain/tax-classes/services/tax-classes.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { taxClassActivitySubject } from '@vritti/commerce-activities';
import { OrgTaxClassesService } from './org-tax-classes.service';

const standard = { id: 'tc', code: 'standard', name: 'Standard', isActive: true, isSystem: false, canDelete: true };

function setup(after: Partial<typeof standard> = {}) {
  const record = jest.fn();
  const findById = jest
    .fn()
    .mockResolvedValueOnce(standard)
    .mockResolvedValue({ ...standard, ...after });
  const taxClasses = {
    create: jest.fn().mockResolvedValue({ success: true, message: 'created', data: standard }),
    update: jest.fn().mockResolvedValue({ success: true, message: 'updated' }),
    setActive: jest.fn().mockResolvedValue({ success: true, message: 'set' }),
    delete: jest.fn().mockResolvedValue({ success: true, message: 'deleted' }),
    findById,
  };
  const service = new OrgTaxClassesService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    taxClasses as unknown as TaxClassesDomainService,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, taxClasses };
}

describe('OrgTaxClassesService activity', () => {
  it('records a new class with its code and state', async () => {
    const { service, record } = setup();
    await service.create({ code: 'standard', name: 'Standard', isActive: true });
    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), {
      action: 'tax_class.created',
      params: { code: 'standard', isActive: true },
    });
  });

  it('records a rename as the change of its name', async () => {
    const { service, record } = setup({ name: 'Standard Rate' });
    await service.update('tc', { name: 'Standard Rate' });
    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), {
      action: 'tax_class.changed',
      params: {},
      changes: [{ field: 'name', from: 'Standard', to: 'Standard Rate' }],
    });
  });

  it('records nothing when a save changes nothing', async () => {
    const { service, record } = setup();
    await service.update('tc', { name: 'Standard' });
    expect(record).not.toHaveBeenCalled();
  });

  it('records a deactivation, and nothing when the class already has that state', async () => {
    const { service, record } = setup();
    await service.setActive('tc', false);
    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), { action: 'tax_class.deactivated', params: {} });

    const again = setup();
    await again.service.setActive('tc', true);
    expect(again.record).not.toHaveBeenCalled();
  });

  it('records a delete before deleting', async () => {
    const { service, record, taxClasses } = setup();
    await service.delete('tc');
    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), { action: 'tax_class.deleted', params: {} });
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(taxClasses.delete.mock.invocationCallOrder[0]);
  });
});
