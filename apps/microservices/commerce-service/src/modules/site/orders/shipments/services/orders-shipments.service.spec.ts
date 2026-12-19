import 'reflect-metadata';
import { RpcException } from '@nestjs/microservices';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import type { LogisticsClientService } from '@/common/clients/logistics-client.service';
import type { Order } from '@/db/schema';
import type { OrdersShippingService } from '../../shipping/services/orders-shipping.service';
import { OrderLabelsStatusValues } from '../dto/entity/orders-labels.dto';
import { OrdersShipmentsService } from './orders-shipments.service';

jest.mock('node:timers/promises', () => ({ setTimeout: jest.fn().mockResolvedValue(undefined) }));

const HEADERS = {} as NatsHeaders;
const LABEL = { packageId: 'package-1', sequence: 1, awbNumber: 'SF123', url: 'https://labels.example/SF123.pdf' };
const THROTTLED = new RpcException({ status: 429, label: 'Too Many Requests', detail: 'Throttled' });

function order(id: string): Order {
  return { id, orderNumber: `ORD-${id}` } as Order;
}

function build(shipmentsByOrder: Record<string, { id: string; status: string }[]>) {
  const logistics = { send: jest.fn() };
  const shipping = {
    requireOrder: jest.fn((orderId: string) => Promise.resolve(order(orderId))),
    findShipments: jest.fn((orderId: string) => Promise.resolve(shipmentsByOrder[orderId] ?? [])),
  };
  const service = new OrdersShipmentsService(
    {} as never,
    logistics as unknown as LogisticsClientService,
    {} as never,
    {} as never,
    shipping as unknown as OrdersShippingService,
    {} as never,
    {} as never,
  );
  return { service, logistics };
}

describe('OrdersShipmentsService labelsForOrders', () => {
  it("returns each order's labels in the order given, and names an order with no live shipment", async () => {
    const { service, logistics } = build({
      a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }],
      b: [{ id: 'shipment-b', status: 'CANCELLED' }],
    });
    logistics.send.mockResolvedValue({ labels: [LABEL] });

    const { orders } = await service.labelsForOrders({ orderIds: ['b', 'a'] }, HEADERS);

    expect(orders).toEqual([
      { orderId: 'b', orderNumber: 'ORD-b', status: OrderLabelsStatusValues.UNBOOKED },
      {
        orderId: 'a',
        orderNumber: 'ORD-a',
        status: OrderLabelsStatusValues.READY,
        shipmentId: 'shipment-a',
        labels: [LABEL],
      },
    ]);
    expect(logistics.send).toHaveBeenCalledTimes(1);
  });

  it('asks again while the courier throttles, and takes the labels once it answers', async () => {
    const { service, logistics } = build({ a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }] });
    logistics.send.mockRejectedValueOnce(THROTTLED).mockResolvedValueOnce({ labels: [LABEL] });

    const { orders } = await service.labelsForOrders({ orderIds: ['a'] }, HEADERS);

    expect(orders[0].status).toBe(OrderLabelsStatusValues.READY);
    expect(logistics.send).toHaveBeenCalledTimes(2);
  });

  it('gives up as throttled after the last wait', async () => {
    const { service, logistics } = build({ a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }] });
    logistics.send.mockRejectedValue(THROTTLED);

    const { orders } = await service.labelsForOrders({ orderIds: ['a'] }, HEADERS);

    expect(orders[0].status).toBe(OrderLabelsStatusValues.THROTTLED);
    expect(logistics.send).toHaveBeenCalledTimes(4);
  });

  it('counts any other refusal, or no labels, as unreadable without asking again', async () => {
    const { service, logistics } = build({
      a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }],
      b: [{ id: 'shipment-b', status: 'PICKUP_PENDING' }],
    });
    logistics.send
      .mockRejectedValueOnce(new RpcException({ status: 400, label: 'Labels Unavailable', detail: 'No label' }))
      .mockResolvedValueOnce({ labels: [] });

    const { orders } = await service.labelsForOrders({ orderIds: ['a', 'b'] }, HEADERS);

    expect(orders.map((entry) => entry.status)).toEqual([
      OrderLabelsStatusValues.UNREADABLE,
      OrderLabelsStatusValues.UNREADABLE,
    ]);
    expect(logistics.send).toHaveBeenCalledTimes(2);
  });
});
