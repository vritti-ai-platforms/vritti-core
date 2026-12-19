import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SupplierBillingDomainRepository, SupplierBillingRow } from '../repositories/supplier-billing.repository';
import type { SupplierBillingPaymentsDomainRepository } from '../repositories/supplier-billing-payments.repository';
import {
  assertPayable,
  outstandingOf,
  paymentStatusOf,
  SupplierBillingPaymentsDomainService,
} from './supplier-billing-payments.service';

beforeAll(() => Logger.overrideLogger(false));

const billing = (overrides: Partial<SupplierBillingRow> = {}) =>
  ({
    id: 'sb-1',
    documentNumber: 'ST/26-27/00001',
    openHoldCount: 0,
    isSupplierPaymentBlocked: false,
    ...overrides,
  }) as SupplierBillingRow;

describe('supplier invoice balance', () => {
  it('adds debit notes and takes credit notes and payments off', () => {
    const balance = { totalAmount: 10000n, debitedAmount: 500n, creditedAmount: 462n, paidAmount: 4000n };
    expect(outstandingOf(balance)).toBe(6038n);
    expect(paymentStatusOf(balance)).toBe('PARTIAL');
    expect(paymentStatusOf({ ...balance, paidAmount: 10038n })).toBe('PAID');
    expect(paymentStatusOf({ ...balance, paidAmount: 0n })).toBe('UNPAID');
  });

  it('refuses paying while a hold is open or the supplier is blocked', () => {
    expect(() => assertPayable(billing({ openHoldCount: 1 }))).toThrow(BadRequestException);
    expect(() => assertPayable(billing({ isSupplierPaymentBlocked: true }))).toThrow(BadRequestException);
    expect(() => assertPayable(billing())).not.toThrow();
  });
});

describe('SupplierBillingPaymentsDomainService.createIntercompany', () => {
  function setup(paidAmount = 0n) {
    const repository = {
      createOne: jest.fn().mockResolvedValue({ id: 'sbp-1' }),
      findBalance: jest
        .fn()
        .mockResolvedValue({ totalAmount: 10000n, debitedAmount: 0n, creditedAmount: 0n, paidAmount }),
    };
    const invoicesRepository = { update: jest.fn().mockResolvedValue(undefined) };
    const service = new SupplierBillingPaymentsDomainService(
      repository as unknown as SupplierBillingPaymentsDomainRepository,
      invoicesRepository as unknown as SupplierBillingDomainRepository,
    );
    return { service, repository, invoicesRepository };
  }

  const input = {
    supplierBillingId: 'sb-1',
    customerBillingPaymentId: 'pay-1',
    amount: 6000n,
    paymentDate: '2026-12-16',
    method: 'NETTING' as const,
    reference: null,
    createdBy: 'user-1',
  };

  it('records the payment linked to the seller’s and refreshes the status', async () => {
    const { service, repository, invoicesRepository } = setup();
    await service.createIntercompany(billing(), input);
    expect(repository.createOne).toHaveBeenCalledWith(
      expect.objectContaining({ supplierBillingId: 'sb-1', customerBillingPaymentId: 'pay-1', amount: 6000n }),
    );
    expect(invoicesRepository.update).toHaveBeenCalledWith('sb-1', { paymentStatus: 'UNPAID' });
  });

  it('refuses more than is outstanding, and a held invoice (400)', async () => {
    await expect(setup(5000n).service.createIntercompany(billing(), input)).rejects.toBeInstanceOf(BadRequestException);
    const { service, repository } = setup();
    await expect(service.createIntercompany(billing({ openHoldCount: 2 }), input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.createOne).not.toHaveBeenCalled();
  });
});
