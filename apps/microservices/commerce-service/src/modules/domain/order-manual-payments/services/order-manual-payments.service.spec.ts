import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { OrderPaymentMethodValues } from '@/db/schema';
import type { OrderManualPaymentsDomainRepository } from '../repositories/order-manual-payments.repository';
import { OrderManualPaymentsDomainService } from './order-manual-payments.service';

const order = { id: 'order-1', orderNumber: 'ORD-00001', currencyCode: 'INR' };

function amount(value: string, currency = 'INR'): CurrencyAmountDto {
  return Object.assign(new CurrencyAmountDto(), { currency, value });
}

function payment() {
  return {
    id: 'payment-1',
    organizationId: 'org-1',
    legalEntityId: 'le-1',
    siteId: 'site-1',
    orderId: 'order-1',
    amount: 30000n,
    currencyCode: 'INR',
    method: OrderPaymentMethodValues.UPI,
    reference: 'UPI-123',
    paidAt: new Date('2026-12-13T10:00:00Z'),
    notes: null,
    createdBy: 'user-1',
    createdAt: new Date('2026-12-13T10:01:00Z'),
    updatedAt: new Date('2026-12-13T10:01:00Z'),
  };
}

function setup() {
  const repository = {
    create: jest.fn().mockResolvedValue(payment()),
    update: jest.fn(),
    delete: jest.fn(),
    findInOrder: jest.fn().mockResolvedValue(payment()),
    findAllByOrderId: jest.fn().mockResolvedValue([payment()]),
  };
  return {
    service: new OrderManualPaymentsDomainService(repository as unknown as OrderManualPaymentsDomainRepository),
    repository,
  };
}

beforeAll(() => Logger.overrideLogger(false));

describe('OrderManualPaymentsDomainService', () => {
  it('records a payment in minor units of the order currency', async () => {
    const { service, repository } = setup();
    const result = await service.create(order, {
      id: 'order-1',
      amount: amount('300.00'),
      method: OrderPaymentMethodValues.UPI,
      reference: 'UPI-123',
      paidAt: '2026-12-13T10:00:00Z',
      createdBy: 'user-1',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ orderId: 'order-1', amount: 30000n, currencyCode: 'INR', createdBy: 'user-1' }),
    );
    expect(result.data).toEqual({ id: 'payment-1' });
  });

  it.each([
    ['in another currency', amount('300', 'USD')],
    ['of zero', amount('0')],
  ])('refuses a payment %s', async (_, value) => {
    const { service, repository } = setup();
    await expect(
      service.create(order, {
        id: 'order-1',
        amount: value,
        method: OrderPaymentMethodValues.CASH,
        paidAt: '2026-12-13T10:00:00Z',
        createdBy: 'user-1',
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('changes a payment of the order', async () => {
    const { service, repository } = setup();
    await service.update(order, {
      id: 'order-1',
      paymentId: 'payment-1',
      amount: amount('250.50'),
      method: OrderPaymentMethodValues.CASH,
      paidAt: '2026-12-13T11:00:00Z',
    });
    expect(repository.update).toHaveBeenCalledWith(
      'payment-1',
      expect.objectContaining({ amount: 25050n, method: OrderPaymentMethodValues.CASH, reference: null }),
    );
  });

  it('lists the payments with their amount in major units', async () => {
    const { service } = setup();
    const [row] = await service.findAllByOrderId('order-1');
    expect(row.amount).toEqual({ currency: 'INR', value: '300.00' });
  });

  it('deletes a payment of the order and refuses one of another order', async () => {
    const { service, repository } = setup();
    await service.delete(order, { id: 'order-1', paymentId: 'payment-1' });
    expect(repository.delete).toHaveBeenCalledWith('payment-1');

    repository.findInOrder.mockResolvedValue(undefined);
    await expect(service.delete(order, { id: 'order-1', paymentId: 'payment-2' })).rejects.toMatchObject({
      status: 404,
    });
  });
});
