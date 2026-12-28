import type { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import type { GatewayRegistry } from '@domain/gateways/gateway-registry';
import type { PaymentIntentsDomainService } from '@domain/payment-intents/services/payment-intents.service';
import type { PaymentPartRefundsDomainRepository } from '@domain/payment-part-refunds/repositories/payment-part-refunds.repository';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { PaymentIntent, PaymentPartRefund } from '@/db/schema';
import { PaymentIntentsPartRefundsService } from './payment-intents-part-refunds.service';

beforeAll(() => Logger.overrideLogger(false));

const intent = {
  id: '01a283d0-89a3-7c28-9e1e-7a71273ff199',
  amount: 7_416_000n,
  currency: 'INR',
  status: 'SUCCEEDED',
  gatewayCode: 'razorpay',
  providerPaymentId: 'pay_1',
  providerOrderId: 'order_1',
  configId: 'config-1',
} as PaymentIntent;

function setup(overrides: Partial<PaymentIntent> = {}) {
  const parts: PaymentPartRefund[] = [];
  const paid = { ...intent, ...overrides };
  const repository = {
    findByIntentId: jest.fn(async () => [...parts]),
    findByReference: jest.fn(async (_id: string, referenceId: string) =>
      parts.find((part) => part.referenceId === referenceId),
    ),
    create: jest.fn(async (data: Partial<PaymentPartRefund>) => {
      const row = { id: `part-${parts.length + 1}`, refundedAt: null, ...data } as PaymentPartRefund;
      parts.push(row);
      return row;
    }),
    update: jest.fn(async (id: string, patch: Partial<PaymentPartRefund>) => {
      const index = parts.findIndex((part) => part.id === id);
      parts[index] = { ...parts[index], ...patch };
      return parts[index];
    }),
  };
  const transport = {
    refundPayment: jest.fn().mockResolvedValue({ providerRefundId: 'rfnd_1', status: 'pending' }),
    findRefund: jest.fn().mockResolvedValue(null),
  };
  const service = new PaymentIntentsPartRefundsService(
    { runInTransaction: (work: () => Promise<unknown>) => work() } as unknown as PrimaryDatabaseService,
    { resolve: () => transport } as unknown as GatewayRegistry,
    { lock: async () => paid, require: async () => paid } as unknown as PaymentIntentsDomainService,
    { getDecryptedCredentials: async () => ({ credentials: {} }) } as unknown as GatewayConfigsDomainService,
    repository as unknown as PaymentPartRefundsDomainRepository,
  );
  return { service, parts, transport };
}

const part = { paymentIntentId: intent.id, referenceId: 'order-1', amountMinor: '90000' };

describe('PaymentIntentsPartRefundsService', () => {
  it('refunds part of a payment once, whoever asks again', async () => {
    const { service, parts, transport } = setup();
    expect(await service.refund(part)).toMatchObject({
      status: 'PENDING',
      amount: { currency: 'INR', value: '900.00' },
      providerRefundId: 'rfnd_1',
    });
    await service.refund(part);
    expect(transport.refundPayment).toHaveBeenCalledTimes(1);
    expect(transport.refundPayment).toHaveBeenCalledWith({}, expect.objectContaining({ amount: 90000n, part: true }));
    expect(parts).toHaveLength(1);
  });

  it('looks a refund up whose answer was lost, and asks again only when the gateway never took it', async () => {
    const { service, transport } = setup();
    transport.refundPayment.mockRejectedValueOnce(new Error('socket hang up'));
    expect((await service.refund(part)).status).toBe('PENDING');

    transport.findRefund.mockResolvedValueOnce({
      providerRefundId: 'rfnd_9',
      providerPaymentId: 'pay_1',
      amount: 90000n,
      status: 'processed',
      errorDescription: null,
    });
    expect(await service.refund(part)).toMatchObject({ status: 'REFUNDED', providerRefundId: 'rfnd_9' });
    expect(transport.refundPayment).toHaveBeenCalledTimes(1);
  });

  it('asks again under the same id when the gateway never took it', async () => {
    const { service, transport } = setup();
    transport.refundPayment.mockRejectedValueOnce(new Error('socket hang up'));
    await service.refund(part);
    await service.refund(part);
    const [first, second] = transport.refundPayment.mock.calls.map(([, request]) => request.refundId);
    expect(second).toBe(first);
  });

  it('keeps why the gateway refused, and lets it be asked again', async () => {
    const { service, transport } = setup();
    transport.refundPayment.mockRejectedValueOnce(
      new BadRequestException({ label: 'Refund Refused', detail: 'Not enough balance.' }),
    );
    expect(await service.refund(part)).toMatchObject({ status: 'FAILED', failureMessage: 'Not enough balance.' });
    expect((await service.refund(part)).status).toBe('PENDING');
  });

  it('never returns the whole payment in parts', async () => {
    const { service } = setup({ amount: 100000n });
    await service.refund(part);
    await expect(service.refund({ ...part, referenceId: 'order-2', amountMinor: '10000' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('takes a refund the gateway reports before its answer was written down', async () => {
    const { service, parts, transport } = setup();
    transport.refundPayment.mockRejectedValueOnce(new Error('socket hang up'));
    await service.refund(part);
    const reported = {
      providerRefundId: 'rfnd_2',
      providerPaymentId: 'pay_1',
      amount: 90000n,
      status: 'processed' as const,
      errorDescription: null,
    };
    expect(await service.apply(intent, reported)).toBe(true);
    expect(parts[0].status).toBe('REFUNDED');
    expect(await service.apply(intent, { ...reported, providerRefundId: 'rfnd_3' })).toBe(false);
  });
});
