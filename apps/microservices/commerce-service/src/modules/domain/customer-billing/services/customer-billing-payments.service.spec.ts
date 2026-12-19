import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CustomerBilling } from '@/db/schema';
import type { CustomerBillingDomainRepository } from '../repositories/customer-billing.repository';
import type { CustomerBillingPaymentsDomainRepository } from '../repositories/customer-billing-payments.repository';
import {
  CustomerBillingPaymentsDomainService,
  outstandingOf,
  paymentStatusOf,
} from './customer-billing-payments.service';

beforeAll(() => Logger.overrideLogger(false));

describe('outstandingOf / paymentStatusOf', () => {
  it('takes credit notes and payments off the total', () => {
    expect(outstandingOf({ totalAmount: 10000n, creditedAmount: 462n, paidAmount: 4000n })).toBe(5538n);
  });

  it('is unpaid until something is paid, part paid after, paid once nothing is outstanding', () => {
    expect(paymentStatusOf({ totalAmount: 10000n, creditedAmount: 462n, paidAmount: 0n })).toBe('UNPAID');
    expect(paymentStatusOf({ totalAmount: 10000n, creditedAmount: 0n, paidAmount: 1n })).toBe('PARTIAL');
    expect(paymentStatusOf({ totalAmount: 10000n, creditedAmount: 462n, paidAmount: 9538n })).toBe('PAID');
    expect(paymentStatusOf({ totalAmount: 10000n, creditedAmount: 10000n, paidAmount: 0n })).toBe('PAID');
  });
});

describe('CustomerBillingPaymentsDomainService.create', () => {
  const invoice = (overrides: Partial<CustomerBilling> = {}) =>
    ({
      id: 'si-1',
      documentType: 'INVOICE',
      invoiceNumber: 'ST/26-27/00001',
      invoiceDate: '2026-12-14',
      paymentStatus: 'UNPAID',
      ...overrides,
    }) as CustomerBilling;

  function setup(found: CustomerBilling | undefined = invoice(), paidAmount = 0n) {
    const repository = { createOne: jest.fn().mockResolvedValue({ id: 'pay-1' }) };
    const invoicesRepository = {
      findById: jest.fn().mockResolvedValue(found),
      findBalance: jest.fn().mockResolvedValue({ totalAmount: 10000n, creditedAmount: 0n, paidAmount }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const service = new CustomerBillingPaymentsDomainService(
      repository as unknown as CustomerBillingPaymentsDomainRepository,
      invoicesRepository as unknown as CustomerBillingDomainRepository,
    );
    return { service, repository, invoicesRepository };
  }

  const input = {
    customerBillingId: 'si-1',
    amount: 6000n,
    paymentDate: '2026-12-16',
    method: 'BANK_TRANSFER' as const,
    reference: 'UTR123',
    createdBy: 'user-1',
  };

  it('records the payment and refreshes the status', async () => {
    const { service, repository, invoicesRepository } = setup();
    await service.create(input);
    expect(repository.createOne).toHaveBeenCalledWith(
      expect.objectContaining({ customerBillingId: 'si-1', amount: 6000n }),
    );
    expect(invoicesRepository.update).toHaveBeenCalledWith(
      'si-1',
      expect.objectContaining({ paymentStatus: expect.any(String) }),
    );
  });

  it('refuses more than is outstanding (400)', async () => {
    const { service, repository } = setup(invoice(), 5000n);
    await expect(service.create(input)).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createOne).not.toHaveBeenCalled();
  });

  it('refuses a payment dated before the invoice (400)', async () => {
    await expect(setup().service.create({ ...input, paymentDate: '2026-12-01' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses a credit note and an invoice within one company (400)', async () => {
    await expect(setup(invoice({ documentType: 'CREDIT_NOTE' })).service.create(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(setup(invoice({ paymentStatus: null })).service.create(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
