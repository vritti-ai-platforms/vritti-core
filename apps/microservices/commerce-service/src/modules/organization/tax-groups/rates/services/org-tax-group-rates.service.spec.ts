import 'reflect-metadata';
import type { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxGroupRateDto } from '@domain/tax-groups/dto/entity/tax-group-rate.dto';
import type { TaxGroupRatesDomainService } from '@domain/tax-groups/services/tax-group-rates.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { taxGroupActivitySubject } from '@vritti/commerce-activities';
import { OrgTaxGroupRatesService } from './org-tax-group-rates.service';

function rate(overrides: Partial<TaxGroupRateDto> = {}): TaxGroupRateDto {
  return {
    id: 'r1',
    taxGroupId: 'g18',
    taxComponentId: 'cgst',
    taxComponentCode: 'cgst',
    taxComponentName: 'CGST',
    jurisdictionId: null,
    jurisdictionName: null,
    originJurisdictionId: null,
    originJurisdictionName: null,
    jurisdictionCheck: 'SAME',
    calculation: 'PERCENT',
    rate: 9,
    amount: null,
    measure: null,
    base: 'PRICE',
    sequence: 1,
    validFrom: '2026-01-01',
    validTo: null,
    isCurrent: true,
    ...overrides,
  } as TaxGroupRateDto;
}

const cgst = { id: 'cgst', name: 'CGST' };
const recorded = {
  component: cgst,
  jurisdiction: null,
  originJurisdiction: null,
  percent: 9,
  amount: null,
  measure: null,
  validFrom: '2026-01-01',
  validTo: null,
};
const perLitre = (value: string) =>
  ({
    calculation: 'AMOUNT_PER_MEASURE',
    rate: null,
    amount: { currency: 'INR', value },
    measure: 'LITRE',
  }) as Partial<TaxGroupRateDto>;

function setup(details: TaxGroupRateDto[] = []) {
  const record = jest.fn();
  const findDetailById = jest.fn();
  for (const detail of details) findDetailById.mockResolvedValueOnce(detail);
  const rates = {
    create: jest.fn(),
    update: jest.fn().mockResolvedValue({ success: true, message: 'updated' }),
    delete: jest.fn().mockResolvedValue({ success: true, message: 'removed' }),
    findDetailById,
  };
  const service = new OrgTaxGroupRatesService(
    { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) } as unknown as PrimaryDatabaseService,
    rates as unknown as TaxGroupRatesDomainService,
    { record } as unknown as ActivitiesDomainService,
  );
  return { service, record, rates };
}

describe('OrgTaxGroupRatesService activity', () => {
  it('records a new rate on its group, with the rate it cut short', async () => {
    const { service, record, rates } = setup();
    rates.create.mockResolvedValue({
      response: { success: true, message: 'added', data: rate({ id: 'r2', validFrom: '2026-07-01' }) },
      ended: rate({ rate: 6, validTo: '2026-06-30' }),
    });

    await service.create({
      taxGroupId: 'g18',
      taxComponentId: 'cgst',
      calculation: 'PERCENT',
      rate: 9,
      base: 'PRICE',
      sequence: 1,
      validFrom: '2026-07-01',
    });

    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.rate_added',
      params: {
        rate: { ...recorded, validFrom: '2026-07-01' },
        endedRate: { ...recorded, percent: 6, validTo: '2026-06-30' },
      },
    });
  });

  it('records the fields an edit changed, naming the jurisdiction', async () => {
    const telangana = { id: 'tg', name: 'Telangana' };
    const { service, record } = setup([
      rate(),
      rate({ rate: 14, jurisdictionId: 'tg', jurisdictionName: 'Telangana' }),
    ]);

    await service.update({ id: 'r1', taxGroupId: 'g18', rate: 14, jurisdictionId: 'tg' });

    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.rate_changed',
      params: { component: cgst, jurisdiction: telangana, amount: null },
      changes: [
        { field: 'jurisdiction', from: null, to: telangana },
        { field: 'percent', from: 9, to: 14 },
      ],
    });
  });

  it('records an edit that changed only the amount', async () => {
    const { service, record } = setup([rate(perLitre('10.00')), rate(perLitre('12.00'))]);

    await service.update({ id: 'r1', taxGroupId: 'g18' });

    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.rate_changed',
      params: {
        component: cgst,
        jurisdiction: null,
        amount: { from: { currency: 'INR', value: '10.00' }, to: { currency: 'INR', value: '12.00' } },
      },
      changes: [],
    });
  });

  it('records nothing when a save changes nothing', async () => {
    const { service, record } = setup([rate(), rate()]);
    await service.update({ id: 'r1', taxGroupId: 'g18', rate: 9 });
    expect(record).not.toHaveBeenCalled();
  });

  it('records a removal before removing the rate', async () => {
    const { service, record, rates } = setup([rate()]);
    await service.delete('g18', 'r1');
    expect(record).toHaveBeenCalledWith(taxGroupActivitySubject('g18'), {
      action: 'tax_group.rate_removed',
      params: { rate: recorded },
    });
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(rates.delete.mock.invocationCallOrder[0]);
  });
});
