import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxClassGroupDto } from '@domain/tax-groups/dto/entity/tax-class-group.dto';
import type { TaxClassGroupsDomainService } from '@domain/tax-groups/services/tax-class-groups.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { taxClassActivitySubject } from '@vritti/commerce-activities';
import { OrgTaxClassGroupsService } from './org-tax-class-groups.service';

function mapping(overrides: Partial<TaxClassGroupDto> = {}): TaxClassGroupDto {
  return {
    id: 'm1',
    countryCode: 'IN',
    taxClassId: 'tc',
    taxClassCode: 'standard',
    taxClassName: 'Standard',
    taxGroupId: 'g18',
    taxGroupCode: 'gst-18',
    taxGroupName: 'GST 18%',
    maxUnitPrice: null,
    validFrom: '2026-01-01',
    validTo: null,
    isCurrent: true,
    ...overrides,
  } as TaxClassGroupDto;
}

const gst18 = { id: 'g18', name: 'GST 18% (gst-18)' };

function setup(details: TaxClassGroupDto[] = []) {
  const record = jest.fn();
  const findDetailById = jest.fn();
  for (const detail of details) findDetailById.mockResolvedValueOnce(detail);
  const mappings = {
    create: jest.fn(),
    update: jest.fn().mockResolvedValue({ success: true, message: 'updated' }),
    updateOnClass: jest.fn().mockResolvedValue({ success: true, message: 'updated' }),
    delete: jest.fn().mockResolvedValue({ success: true, message: 'removed' }),
    deleteOnClass: jest.fn().mockResolvedValue({ success: true, message: 'removed' }),
    findDetailById,
  };
  const service = new OrgTaxClassGroupsService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    mappings as unknown as TaxClassGroupsDomainService,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, mappings };
}

describe('OrgTaxClassGroupsService activity', () => {
  it('records a new mapping on its class, with the mapping it cut short', async () => {
    const { service, record, mappings } = setup();
    const created = mapping({ id: 'm2', validFrom: '2026-07-01' });
    const ended = mapping({
      taxGroupId: 'g12',
      taxGroupCode: 'gst-12',
      taxGroupName: 'GST 12%',
      validTo: '2026-06-30',
    });
    mappings.create.mockResolvedValue({ response: { success: true, message: 'mapped', data: created }, ended });

    await service.create({ taxGroupId: 'g18', taxClassId: 'tc', validFrom: '2026-07-01' });

    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), {
      action: 'tax_class.group_mapped',
      params: {
        mapping: { group: gst18, countryCode: 'IN', maxUnitPrice: null, validFrom: '2026-07-01', validTo: null },
        endedMapping: {
          group: { id: 'g12', name: 'GST 12% (gst-12)' },
          countryCode: 'IN',
          maxUnitPrice: null,
          validFrom: '2026-01-01',
          validTo: '2026-06-30',
        },
      },
    });
  });

  it('records the fields an edit changed', async () => {
    const { service, record } = setup([
      mapping(),
      mapping({ validTo: '2026-12-31', maxUnitPrice: { currency: 'INR', value: '1000.00' } as never }),
    ]);

    await service.updateOnClass({ id: 'm1', taxClassId: 'tc', validTo: '2026-12-31' });

    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), {
      action: 'tax_class.group_mapping_changed',
      params: { group: gst18, countryCode: 'IN' },
      changes: [
        { field: 'maxUnitPrice', from: null, to: '1000.00' },
        { field: 'currencyCode', from: null, to: 'INR' },
        { field: 'validTo', from: null, to: '2026-12-31' },
      ],
    });
  });

  it('records a mapping moved to another class as leaving the one and joining the other', async () => {
    const { service, record } = setup([mapping(), mapping({ taxClassId: 'tc2' })]);

    await service.update({ id: 'm1', taxGroupId: 'g18', taxClassId: 'tc2' });

    expect(record).toHaveBeenNthCalledWith(1, taxClassActivitySubject('tc'), {
      action: 'tax_class.group_unmapped',
      params: { mapping: expect.objectContaining({ group: gst18 }) },
    });
    expect(record).toHaveBeenNthCalledWith(2, taxClassActivitySubject('tc2'), {
      action: 'tax_class.group_mapped',
      params: { mapping: expect.objectContaining({ group: gst18 }), endedMapping: null },
    });
  });

  it('records a removal on the class before removing it', async () => {
    const { service, record, mappings } = setup([mapping()]);

    await service.delete('g18', 'm1');

    expect(record).toHaveBeenCalledWith(taxClassActivitySubject('tc'), {
      action: 'tax_class.group_unmapped',
      params: {
        mapping: { group: gst18, countryCode: 'IN', maxUnitPrice: null, validFrom: '2026-01-01', validTo: null },
      },
    });
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(mappings.delete.mock.invocationCallOrder[0]);
  });
});
