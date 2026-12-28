import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Logger } from '@nestjs/common';
import type { PaymentsClientService } from '@/common/clients/payments-client.service';
import { OrderDifferenceRefundsService } from './order-difference-refunds.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(order: { refundDueAmount: bigint; paymentIntentId: string | null }, kind = 'SALE') {
  const send = jest.fn().mockResolvedValue({ status: 'PENDING', amount: { currency: 'INR', value: '900.00' } });
  const recordPartRefund = jest.fn();
  const service = new OrderDifferenceRefundsService(
    {
      findRowOrThrow: jest.fn().mockResolvedValue({ id: 'delivery-1', kind }),
      findOrderIds: jest.fn().mockResolvedValue(['order-1']),
    } as unknown as OutboundDeliveriesDomainService,
    {
      findRowOrThrow: jest
        .fn()
        .mockResolvedValue({ id: 'order-1', orderNumber: 'ORD-1', organizationId: 'org-1', ...order }),
      recordPartRefund,
    } as unknown as OrdersDomainService,
    { send } as unknown as PaymentsClientService,
  );
  return { service, send, recordPartRefund };
}

describe('OrderDifferenceRefundsService', () => {
  it('refunds what a paid order came to less', async () => {
    const { service, send, recordPartRefund } = setup({ refundDueAmount: 90000n, paymentIntentId: 'intent-1' });
    await service.refundOwed('delivery-1');
    expect(send).toHaveBeenCalledWith('payments.intents.refundPart', expect.objectContaining({ orgId: 'org-1' }), {
      paymentIntentId: 'intent-1',
      referenceId: 'order-1',
      amountMinor: '90000',
    });
    expect(recordPartRefund).toHaveBeenCalledWith('order-1', { amount: 90000n, refused: false });
  });

  it('leaves the money owed on the order when the refund cannot be asked for', async () => {
    const { service, send, recordPartRefund } = setup({ refundDueAmount: 90000n, paymentIntentId: 'intent-1' });
    send.mockRejectedValueOnce(new Error('payments is down'));
    await service.refundOwed('delivery-1');
    expect(recordPartRefund).toHaveBeenCalledWith('order-1', { amount: 90000n, refused: true });
  });

  it('asks for nothing when nothing is owed, or the stock went to one of our own sites', async () => {
    const paidExactly = setup({ refundDueAmount: 0n, paymentIntentId: 'intent-1' });
    await paidExactly.service.refundOwed('delivery-1');
    const internal = setup({ refundDueAmount: 90000n, paymentIntentId: 'intent-1' }, 'TRANSFER');
    await internal.service.refundOwed('delivery-1');
    expect(paidExactly.send).not.toHaveBeenCalled();
    expect(internal.send).not.toHaveBeenCalled();
  });
});
