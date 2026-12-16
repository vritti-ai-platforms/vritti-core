import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { StockTransferStatusValues } from '@/db/schema';
import type { StockTransferBlockers } from '../dto/entity/stock-transfer-actions.dto';
import type { IntercompanyTerms, StockTransferRow } from '../repositories/stock-transfers.repository';
import { type StockTransferRequestSites, StockTransfersDomainService } from './stock-transfers.service';

beforeAll(() => Logger.overrideLogger(false));

const blockers: StockTransferBlockers = {
  edit: null,
  request: null,
  cancel: null,
  delete: null,
  receive: null,
  issue: null,
};

const sites: StockTransferRequestSites = {
  supplyingRegistrationId: 'reg-supply',
  receivingRegistrationId: 'reg-receive',
  supplyingCurrencyCode: 'INR',
  receivingCurrencyCode: 'INR',
};

const terms: IntercompanyTerms = {
  transferMarkupPercent: '5.00',
  paymentTermId: 'term-30',
  isActive: true,
  postingBlocked: false,
};

const transferRow = (overrides: Partial<StockTransferRow> = {}): StockTransferRow =>
  ({
    id: 'st-1',
    transferNumber: 'ST-202612-0001',
    status: StockTransferStatusValues.DRAFT,
    supplierId: 'sup-1',
    supplierCode: 'kompally-warehouse',
    legalEntityId: 'le-b',
    supplyingLegalEntityId: 'le-a',
    ...overrides,
  }) as StockTransferRow;

// The transfer rules over a stubbed repository; both legal entities in India unless a test says otherwise
function setup({
  found = terms,
  enrolled = true,
  countries = new Map([
    ['le-a', 'IN'],
    ['le-b', 'IN'],
  ]),
} = {}) {
  const repository = {
    findIntercompanyTerms: jest.fn().mockResolvedValue(enrolled ? found : undefined),
    findLegalEntityCountries: jest.fn().mockResolvedValue(countries),
    updateInStatus: jest.fn().mockResolvedValue(true),
  };
  const service = new StockTransfersDomainService(repository as never, {} as never);
  return { service, repository };
}

describe('StockTransfersDomainService.request', () => {
  it('snapshots the markup and payment term for a transfer from another legal entity', async () => {
    const { service, repository } = setup();
    await service.request(transferRow(), sites, 'user-1', blockers);
    expect(repository.findIntercompanyTerms).toHaveBeenCalledWith('sup-1', 'le-b');
    expect(repository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.DRAFT],
      expect.objectContaining({
        status: StockTransferStatusValues.REQUESTED,
        supplyingRegistrationId: 'reg-supply',
        receivingRegistrationId: 'reg-receive',
        transferMarkupPercent: '5.00',
        paymentTermId: 'term-30',
      }),
    );
  });

  it('takes no terms within one legal entity, and needs no registrations', async () => {
    const { service, repository } = setup();
    await service.request(
      transferRow({ supplyingLegalEntityId: 'le-b' }),
      { ...sites, supplyingRegistrationId: null, receivingRegistrationId: null },
      'user-1',
      blockers,
    );
    expect(repository.findIntercompanyTerms).not.toHaveBeenCalled();
    expect(repository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.DRAFT],
      expect.objectContaining({ transferMarkupPercent: null, paymentTermId: null }),
    );
  });
});

describe('StockTransfersDomainService.requireIntercompanyTerms', () => {
  it('refuses a supplier the receiving legal entity has not enrolled', async () => {
    const { service } = setup({ enrolled: false });
    await expect(service.requireIntercompanyTerms(transferRow(), sites)).rejects.toMatchObject({
      status: 400,
      response: { label: 'Not Enrolled in the Legal Entity' },
    });
  });

  it('refuses a supplier inactive in the receiving legal entity', async () => {
    const { service } = setup({ found: { ...terms, isActive: false } });
    await expect(service.requireIntercompanyTerms(transferRow(), sites)).rejects.toMatchObject({
      response: { label: 'Supplier Inactive' },
    });
  });

  it('refuses a supplier the receiving legal entity blocks posting for', async () => {
    const { service } = setup({ found: { ...terms, postingBlocked: true } });
    await expect(service.requireIntercompanyTerms(transferRow(), sites)).rejects.toMatchObject({
      response: { label: 'Posting Blocked' },
    });
  });

  it('refuses when a site has no tax registration', async () => {
    const { service } = setup();
    await expect(
      service.requireIntercompanyTerms(transferRow(), { ...sites, receivingRegistrationId: null }),
    ).rejects.toMatchObject({ response: { label: 'Tax Registration Needed' } });
  });

  it('refuses legal entities in different countries', async () => {
    const { service } = setup({
      countries: new Map([
        ['le-a', 'IN'],
        ['le-b', 'OM'],
      ]),
    });
    await expect(service.requireIntercompanyTerms(transferRow(), sites)).rejects.toMatchObject({
      response: { label: 'Different Countries' },
    });
  });

  it('refuses legal entities keeping books in different currencies', async () => {
    const { service } = setup();
    await expect(
      service.requireIntercompanyTerms(transferRow(), { ...sites, receivingCurrencyCode: 'USD' }),
    ).rejects.toMatchObject({ response: { label: 'Different Currencies' } });
  });
});
