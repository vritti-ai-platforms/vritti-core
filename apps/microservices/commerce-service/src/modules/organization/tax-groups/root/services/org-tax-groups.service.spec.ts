import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxGroupDto } from '@domain/tax-groups/dto/entity/tax-group.dto';
import type { TaxGroupsDomainService } from '@domain/tax-groups/services/tax-groups.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { taxGroupActivitySubject } from '@vritti/commerce-activities';
import { OrgTaxGroupsService } from './org-tax-groups.service';

const gst18 = {
  id: 'g18',
  countryCode: 'IN',
  code: 'gst-18',
  name: 'GST 18%',
  treatment: 'TAXABLE',
  legalText: null,
  isActive: true,
} as TaxGroupDto;

function setup(after: Partial<TaxGroupDto> = {}) {
  const record = jest.fn();
  const taxGroups = {
    create: jest.fn().mockResolvedValue({ success: true, message: 'created', data: gst18 }),
    update: jest.fn().mockResolvedValue({ success: true, message: 'updated' }),
    setActive: jest.fn().mockResolvedValue({ success: true, message: 'set' }),
    delete: jest.fn().mockResolvedValue({ success: true, message: 'deleted' }),
    findById: jest
      .fn()
      .mockResolvedValueOnce(gst18)
      .mockResolvedValue({ ...gst18, ...after }),
  };
  const service = new OrgTaxGroupsService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    taxGroups as unknown as TaxGroupsDomainService,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, taxGroups };
}

describe('OrgTaxGroupsService activity', () => {
  it('records a new group with its country, code and state', async () => {
    const { service, record } = setup();
    await service.create({
      countryCode: 'IN',
      code: 'gst-18',
      name: 'GST 18%',
      treatment: 'TAXABLE',
      isActive: true,
    });
    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.created',
      params: { countryCode: 'IN', code: 'gst-18', isActive: true },
    });
  });

  it('records only the fields an edit changed', async () => {
    const { service, record } = setup({ treatment: 'EXEMPT', legalText: 'Exempt supply' });
    await service.update('g18', { name: 'GST 18%', treatment: 'EXEMPT', legalText: 'Exempt supply' });
    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.changed',
      params: {},
      changes: [
        { field: 'treatment', from: 'TAXABLE', to: 'EXEMPT' },
        { field: 'legalText', from: null, to: 'Exempt supply' },
      ],
    });
  });

  it('records nothing when a save changes nothing', async () => {
    const { service, record } = setup();
    await service.update('g18', { name: 'GST 18%' });
    expect(record).not.toHaveBeenCalled();
  });

  it('records a deactivation, and nothing when the group already has that state', async () => {
    const { service, record } = setup();
    await service.setActive('g18', false);
    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.deactivated',
      params: {},
    });

    const again = setup();
    await again.service.setActive('g18', true);
    expect(again.record).not.toHaveBeenCalled();
  });

  it('records a delete before deleting', async () => {
    const { service, record, taxGroups } = setup();
    await service.delete('g18');
    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), { action: 'tax_group.deleted', params: {} });
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(taxGroups.delete.mock.invocationCallOrder[0]);
  });
});
