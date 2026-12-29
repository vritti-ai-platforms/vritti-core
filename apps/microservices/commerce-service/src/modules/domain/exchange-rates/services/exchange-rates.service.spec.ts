import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type {
  ExchangeRatesDomainRepository,
  ExchangeRateTypesDomainRepository,
} from '../repositories/exchange-rates.repository';
import { ExchangeRatesDomainService } from './exchange-rates.service';

const standard = { id: 'type-1', code: 'standard', name: 'Standard', twoWay: true, referenceCurrencyCode: null };

function setup(
  types: Partial<Record<keyof ExchangeRateTypesDomainRepository, jest.Mock>> = {},
  rates: Partial<Record<keyof ExchangeRatesDomainRepository, jest.Mock>> = {},
) {
  const typesRepository = {
    isTaken: jest.fn().mockResolvedValue(false),
    create: jest.fn().mockResolvedValue(standard),
    findById: jest.fn().mockResolvedValue(standard),
    findSettings: jest.fn().mockResolvedValue(undefined),
    saveSettings: jest.fn(),
    deleteSettings: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    ...types,
  };
  const ratesRepository = {
    hasPair: jest.fn().mockResolvedValue(false),
    startsOn: jest.fn().mockResolvedValue(false),
    hasBothDirections: jest.fn().mockResolvedValue(false),
    hasRateOutside: jest.fn().mockResolvedValue(false),
    create: jest.fn().mockResolvedValue({ id: 'rate-1' }),
    findInForce: jest.fn().mockResolvedValue([]),
    ...rates,
  };
  const service = new ExchangeRatesDomainService(
    typesRepository as unknown as ExchangeRateTypesDomainRepository,
    ratesRepository as unknown as ExchangeRatesDomainRepository,
  );
  return { service, typesRepository, ratesRepository };
}

const usdInr = {
  rateTypeId: 'type-1',
  fromCurrencyCode: 'USD',
  toCurrencyCode: 'INR',
  fromUnits: 4,
  toUnits: 333,
  validFrom: '2027-01-01',
};

beforeAll(() => Logger.overrideLogger(false));

describe('ExchangeRatesDomainService', () => {
  it("makes the organization's first rate type the one every kind of document converts at", async () => {
    const { service, typesRepository } = setup();
    await service.createType({ code: 'standard', name: 'Standard', twoWay: true });
    expect(typesRepository.saveSettings).toHaveBeenCalledWith({
      purchasingRateTypeId: 'type-1',
      salesRateTypeId: 'type-1',
      invoiceRateTypeId: 'type-1',
      customsRateTypeId: 'type-1',
    });

    const later = setup({ findSettings: jest.fn().mockResolvedValue({ id: 'settings-1' }) });
    await later.service.createType({ code: 'bank-selling', name: 'Bank Selling', twoWay: false });
    expect(later.typesRepository.saveSettings).not.toHaveBeenCalled();
  });

  it('adds a rate as two whole numbers', async () => {
    const { service, ratesRepository } = setup();
    await service.createRate(usdInr);
    expect(ratesRepository.create).toHaveBeenCalledWith(usdInr);
  });

  it('keeps a pair one way round in a two-way type, and one rate per day', async () => {
    const reversed = setup({}, { hasPair: jest.fn().mockResolvedValue(true) });
    await expect(reversed.service.createRate(usdInr)).rejects.toMatchObject({ status: 409 });
    const sameDay = setup({}, { startsOn: jest.fn().mockResolvedValue(true) });
    await expect(sameDay.service.createRate(usdInr)).rejects.toMatchObject({ status: 409 });
  });

  it('takes only rates against the reference currency in a type that has one', async () => {
    const { service } = setup({ findById: jest.fn().mockResolvedValue({ ...standard, referenceCurrencyCode: 'USD' }) });
    await expect(service.createRate({ ...usdInr, fromCurrencyCode: 'EUR' })).rejects.toMatchObject({ status: 400 });
    await expect(service.createRate(usdInr)).resolves.toMatchObject({ success: true });
    await expect(service.createRate({ ...usdInr, toCurrencyCode: 'USD' })).rejects.toMatchObject({ status: 400 });
  });

  it('refuses to turn a type two-way or onto a reference currency while its rates do not fit', async () => {
    const oneWay = { ...standard, twoWay: false };
    const bothWays = setup(
      { findById: jest.fn().mockResolvedValue(oneWay) },
      { hasBothDirections: jest.fn().mockResolvedValue(true) },
    );
    await expect(bothWays.service.updateType({ id: 'type-1', name: 'Standard', twoWay: true })).rejects.toMatchObject({
      status: 409,
    });
    const outside = setup({}, { hasRateOutside: jest.fn().mockResolvedValue(true) });
    await expect(
      outside.service.updateType({ id: 'type-1', name: 'Standard', twoWay: true, referenceCurrencyCode: 'USD' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('finds what a currency is worth for a kind of document from its rate type', async () => {
    const { service, ratesRepository } = setup(
      { findForUsage: jest.fn().mockResolvedValue(standard) },
      { findInForce: jest.fn().mockResolvedValue([usdInr]) },
    );
    await expect(service.findRatio('PURCHASING', 'INR', 'USD', '2027-01-10')).resolves.toEqual({
      fromUnits: 333,
      toUnits: 4,
    });
    expect(ratesRepository.findInForce).toHaveBeenCalledWith('type-1', ['INR', 'USD'], '2027-01-10');
    const none = setup({ findForUsage: jest.fn().mockResolvedValue(undefined) });
    await expect(none.service.findRatio('SALES', 'USD', 'INR', '2027-01-10')).resolves.toBeNull();
  });

  it('deletes a rate type only without rates, and one documents use only when it is the last', async () => {
    const detail = {
      ...standard,
      rateCount: 0,
      usedByPurchasing: false,
      usedBySales: false,
      usedByInvoices: false,
      usedByCustoms: true,
    };
    const withRates = setup({ findDetail: jest.fn().mockResolvedValue({ ...detail, rateCount: 2 }) });
    await expect(withRates.service.deleteType('type-1')).rejects.toMatchObject({ status: 409 });
    const others = setup({
      findDetail: jest.fn().mockResolvedValue(detail),
      findForTable: jest.fn().mockResolvedValue({ result: [], count: 2 }),
    });
    await expect(others.service.deleteType('type-1')).rejects.toMatchObject({ status: 409 });
    const last = setup({
      findDetail: jest.fn().mockResolvedValue(detail),
      findForTable: jest.fn().mockResolvedValue({ result: [], count: 1 }),
    });
    await last.service.deleteType('type-1');
    expect(last.typesRepository.deleteSettings).toHaveBeenCalled();
    expect(last.typesRepository.delete).toHaveBeenCalledWith('type-1');
  });
});
