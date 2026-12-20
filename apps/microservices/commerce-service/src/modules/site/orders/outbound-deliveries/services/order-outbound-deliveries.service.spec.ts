import 'reflect-metadata';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { OutboundDeliveriesStockService } from '@/modules/site/outbound-deliveries/packing/services/outbound-deliveries-stock.service';
import { OrderOutboundDeliveriesService } from './order-outbound-deliveries.service';

const order = {
  id: 'order-1',
  type: 'DELIVERY',
  partyId: 'party-1',
  customerName: 'Asha',
  customerPhone: '+91',
  shipmentAddress: { countryCode: 'IN', line1: 'MG Road' },
  onHold: false,
  holdReason: null,
};
const line = (id: string, quantity: number) => ({
  id,
  name: id,
  code: null,
  quantity,
  deliveredQuantity: 0,
  cancelledQuantity: 0,
});

function setup(lines: ReturnType<typeof line>[], deliveries: object[], carried: object[] = []) {
  const deliveriesService = {
    findRowsForOrder: jest.fn().mockResolvedValue(deliveries),
    findItemRows: jest.fn().mockResolvedValue(carried),
    create: jest.fn(),
    addLines: jest.fn(),
    followQuantities: jest.fn().mockResolvedValue(true),
  };
  const service = new OrderOutboundDeliveriesService(
    {} as PrimaryDatabaseService,
    {
      findRowOrThrow: jest.fn().mockResolvedValue(order),
      findItemRows: jest.fn().mockResolvedValue(lines),
    } as unknown as OrdersDomainService,
    deliveriesService as unknown as OutboundDeliveriesDomainService,
    {} as OutboundDeliveriesStockService,
  );
  return { service, deliveriesService };
}

describe('OrderOutboundDeliveriesService.sync', () => {
  it('opens a shipped delivery for a shop order once it has something to send', async () => {
    const { service, deliveriesService } = setup([line('line-1', 2)], []);
    await service.sync('order-1');
    expect(deliveriesService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'SALE',
        shipped: true,
        shipTo: { name: 'Asha', phone: '+91', address: order.shipmentAddress },
        lines: [{ source: 'order', orderItemId: 'line-1', name: 'line-1', code: null, quantity: 2 }],
      }),
    );
  });

  it('follows changed lines on its waiting delivery and adds new ones', async () => {
    const waiting = { id: 'delivery-1', status: 'WAITING' };
    const { service, deliveriesService } = setup(
      [line('line-1', 3), line('line-2', 1)],
      [waiting],
      [{ id: 'dl-1', orderItemId: 'line-1', quantity: 2 }],
    );
    await service.sync('order-1');
    expect(deliveriesService.followQuantities).toHaveBeenCalledWith(waiting, new Map([['dl-1', 3]]));
    expect(deliveriesService.addLines).toHaveBeenCalledWith(waiting, [
      { source: 'order', orderItemId: 'line-2', name: 'line-2', code: null, quantity: 1 },
    ]);
  });

  it('leaves a delivery being packed alone', async () => {
    const { service, deliveriesService } = setup([line('line-1', 3)], [{ id: 'delivery-1', status: 'PACKING' }]);
    await service.sync('order-1');
    expect(deliveriesService.create).not.toHaveBeenCalled();
    expect(deliveriesService.followQuantities).not.toHaveBeenCalled();
  });
});
