import 'reflect-metadata';
import type { RecordCustomerBillingSettlementDto } from '@domain/customer-billing/dto/request/record-customer-billing-settlement.dto';
import type { CustomerBillingPaymentsDomainService } from '@domain/customer-billing/services/customer-billing-payments.service';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { CustomerBillingSettlementsService } from './customer-billing-settlements.service';

beforeAll(() => Logger.overrideLogger(false));

const headers = { legalEntityId: 'le-a', userId: 'user-1', orgId: 'org-1' } as unknown as NatsHeaders;

function setup(billing: object | null = { id: 'sb-1' }) {
  const calls: string[] = [];
  const database = {
    runInTransaction: jest.fn(async (work: () => Promise<unknown>) => {
      calls.push('begin');
      const result = await work();
      calls.push('commit');
      return result;
    }),
  };
  const salesPayments = {
    findPayableOrThrow: jest.fn().mockResolvedValue({
      id: 'si-1',
      invoiceNumber: 'ST/26-27/00001',
      legalEntityId: 'le-a',
      buyerLegalEntityId: 'le-b',
      currencyCode: 'INR',
    }),
    create: jest.fn(async () => {
      calls.push('received');
      return { id: 'pay-1' };
    }),
  };
  const billingPayments = {
    enterLegalEntity: jest.fn(async (id: string) => {
      calls.push(`enter ${id}`);
    }),
    createIntercompany: jest.fn(async () => {
      calls.push('paid');
      return { id: 'sbp-1' };
    }),
  };
  const supplierBilling = { findIntercompanyByCustomerBilling: jest.fn().mockResolvedValue(billing) };
  const service = new CustomerBillingSettlementsService(
    database as unknown as PrimaryDatabaseService,
    salesPayments as unknown as CustomerBillingPaymentsDomainService,
    supplierBilling as unknown as SupplierBillingDomainService,
    billingPayments as unknown as SupplierBillingPaymentsDomainService,
  );
  return { service, calls, salesPayments, billingPayments };
}

const dto: RecordCustomerBillingSettlementDto = {
  id: 'si-1',
  amount: { currency: 'INR', value: '60' },
  paymentDate: '2026-12-16',
  method: 'BANK_TRANSFER',
  reference: 'UTR123',
};

describe('CustomerBillingSettlementsService.create', () => {
  it('writes both sides in one transaction, the buyer’s after entering its company', async () => {
    const { service, calls, salesPayments, billingPayments } = setup();
    const result = await service.create(dto, headers);

    expect(calls).toEqual(['begin', 'received', 'enter le-b', 'paid', 'commit']);
    expect(salesPayments.create).toHaveBeenCalledWith(
      expect.objectContaining({ customerBillingId: 'si-1', amount: 6000n }),
    );
    expect(billingPayments.createIntercompany).toHaveBeenCalledWith(
      { id: 'sb-1' },
      expect.objectContaining({ customerBillingPaymentId: 'pay-1', amount: 6000n, method: 'BANK_TRANSFER' }),
    );
    expect(result.data).toEqual({ id: 'pay-1' });
  });

  it('refuses another company’s invoice, another currency and a zero amount (400)', async () => {
    const otherCompany = { ...headers, legalEntityId: 'le-b' } as NatsHeaders;
    await expect(setup().service.create(dto, otherCompany)).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup().service.create({ ...dto, amount: { currency: 'USD' as const, value: '60' } }, headers),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup().service.create({ ...dto, amount: { currency: 'INR' as const, value: '0' } }, headers),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('fails the whole settlement when the buyer has no copy of the invoice', async () => {
    const { service, billingPayments } = setup(null);
    await expect(service.create(dto, headers)).rejects.toBeInstanceOf(BadRequestException);
    expect(billingPayments.createIntercompany).not.toHaveBeenCalled();
  });
});
