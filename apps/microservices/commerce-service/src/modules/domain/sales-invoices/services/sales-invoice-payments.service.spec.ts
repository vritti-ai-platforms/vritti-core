import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SalesInvoice } from '@/db/schema';
import type { SalesInvoicePaymentsDomainRepository } from '../repositories/sales-invoice-payments.repository';
import type { SalesInvoicesDomainRepository } from '../repositories/sales-invoices.repository';
import { outstandingOf, paymentStatusOf, SalesInvoicePaymentsDomainService } from './sales-invoice-payments.service';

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

describe('SalesInvoicePaymentsDomainService.create', () => {
  const invoice = (overrides: Partial<SalesInvoice> = {}) =>
    ({
      id: 'si-1',
      documentType: 'INVOICE',
      invoiceNumber: 'ST/26-27/00001',
      invoiceDate: '2026-12-14',
      paymentStatus: 'UNPAID',
      ...overrides,
    }) as SalesInvoice;

  function setup(found: SalesInvoice | undefined = invoice(), paidAmount = 0n) {
    const repository = { createOne: jest.fn().mockResolvedValue({ id: 'pay-1' }) };
    const invoicesRepository = {
      findById: jest.fn().mockResolvedValue(found),
      findBalance: jest.fn().mockResolvedValue({ totalAmount: 10000n, creditedAmount: 0n, paidAmount }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const service = new SalesInvoicePaymentsDomainService(
      repository as unknown as SalesInvoicePaymentsDomainRepository,
      invoicesRepository as unknown as SalesInvoicesDomainRepository,
    );
    return { service, repository, invoicesRepository };
  }

  const input = {
    salesInvoiceId: 'si-1',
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
      expect.objectContaining({ salesInvoiceId: 'si-1', amount: 6000n }),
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
