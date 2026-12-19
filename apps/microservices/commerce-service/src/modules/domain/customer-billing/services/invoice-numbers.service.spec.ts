import 'reflect-metadata';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { DocumentCountersDomainRepository } from '../repositories/document-counters.repository';
import {
  type InvoiceNumberRequest,
  InvoiceNumbersDomainService,
  MAX_INVOICE_NUMBER_LENGTH,
} from './invoice-numbers.service';

function setup(start = 0n) {
  const counters = new Map<string, bigint>();
  const repository = {
    next: jest.fn(async (key: string) => {
      const next = (counters.get(key) ?? start) + 1n;
      counters.set(key, next);
      return next;
    }),
  };
  const service = new InvoiceNumbersDomainService(repository as unknown as DocumentCountersDomainRepository);
  return { service, repository };
}

const request = (overrides: Partial<InvoiceNumberRequest> = {}): InvoiceNumberRequest => ({
  sellerRegistrationId: 'reg-ts',
  siteId: 'site-1',
  fiscalYearStartMonth: 4,
  documentType: 'INVOICE',
  invoiceDate: '2026-12-15',
  ...overrides,
});

describe('InvoiceNumbersDomainService', () => {
  it('numbers each registration gaplessly in its own series', async () => {
    const { service } = setup();
    expect(await service.next(request())).toBe('IN/26-27/00001');
    expect(await service.next(request())).toBe('IN/26-27/00002');
    expect(await service.next(request({ sellerRegistrationId: 'reg-ka' }))).toBe('IN/26-27/00001');
    expect(await service.next(request())).toBe('IN/26-27/00003');
  });

  it('starts a new series when the fiscal year starts, here in April', async () => {
    const { service, repository } = setup();
    expect(await service.next(request({ invoiceDate: '2027-03-31' }))).toBe('IN/26-27/00001');
    expect(await service.next(request({ invoiceDate: '2027-04-01' }))).toBe('IN/27-28/00001');
    expect(await service.next(request({ invoiceDate: '2027-03-31' }))).toBe('IN/26-27/00002');
    expect(repository.next.mock.calls.map(([key]) => key)).toEqual([
      'customer-billing:IN:registration:reg-ts:2026',
      'customer-billing:IN:registration:reg-ts:2027',
      'customer-billing:IN:registration:reg-ts:2026',
    ]);
  });

  it('labels the 1999-2000 year with two digits each', async () => {
    const { service } = setup();
    expect(await service.next(request({ invoiceDate: '2000-01-10' }))).toBe('IN/99-00/00001');
  });

  it('keeps numbers within 16 characters and grows past five digits', async () => {
    const { service } = setup(999_999n);
    const invoiceNumber = await service.next(request());
    expect(invoiceNumber).toBe('IN/26-27/1000000');
    expect(invoiceNumber.length).toBeLessThanOrEqual(MAX_INVOICE_NUMBER_LENGTH);
  });

  it('refuses once the series outgrows 16 characters', async () => {
    const { service } = setup(9_999_999n);
    await expect(service.next(request())).rejects.toBeInstanceOf(BadRequestException);
  });

  it('numbers a calendar fiscal year by its year alone', async () => {
    const { service } = setup();
    expect(await service.next(request({ fiscalYearStartMonth: 1, invoiceDate: '2026-12-15' }))).toBe('IN/26/00001');
    expect(await service.next(request({ fiscalYearStartMonth: 1, invoiceDate: '2027-01-01' }))).toBe('IN/27/00001');
  });
});
