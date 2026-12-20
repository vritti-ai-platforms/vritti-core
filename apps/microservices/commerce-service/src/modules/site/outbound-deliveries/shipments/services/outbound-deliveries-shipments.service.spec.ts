import 'reflect-metadata';
import { RpcException } from '@nestjs/microservices';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import type { LogisticsClientService } from '@/common/clients/logistics-client.service';
import type { OutboundDelivery } from '@/db/schema';
import type { OutboundDeliveriesShippingService } from '../../shipping/services/outbound-deliveries-shipping.service';
import { OutboundDeliveryLabelsStatusValues } from '../dto/entity/outbound-deliveries-labels.dto';
import { OutboundDeliveriesShipmentsService } from './outbound-deliveries-shipments.service';

jest.mock('node:timers/promises', () => ({ setTimeout: jest.fn().mockResolvedValue(undefined) }));

const HEADERS = {} as NatsHeaders;
const LABEL = { packageId: 'package-1', sequence: 1, awbNumber: 'SF123', url: 'https://labels.example/SF123.pdf' };
const THROTTLED = new RpcException({ status: 429, label: 'Too Many Requests', detail: 'Throttled' });

function delivery(id: string): OutboundDelivery {
  return { id, deliveryNumber: `DLV-${id}` } as OutboundDelivery;
}

function build(shipmentsByDelivery: Record<string, { id: string; status: string }[]>) {
  const logistics = { send: jest.fn() };
  const deliveries = { findRowOrThrow: jest.fn((id: string) => Promise.resolve(delivery(id))) };
  const shipping = {
    findShipments: jest.fn((id: string) => Promise.resolve(shipmentsByDelivery[id] ?? [])),
  };
  const service = new OutboundDeliveriesShipmentsService(
    {} as never,
    logistics as unknown as LogisticsClientService,
    deliveries as never,
    {} as never,
    {} as never,
    {} as never,
    shipping as unknown as OutboundDeliveriesShippingService,
    {} as never,
    {} as never,
  );
  return { service, logistics };
}

describe('OutboundDeliveriesShipmentsService labelsForDeliveries', () => {
  it("returns each delivery's labels in the order given, and names one with no live shipment", async () => {
    const { service, logistics } = build({
      a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }],
      b: [{ id: 'shipment-b', status: 'CANCELLED' }],
    });
    logistics.send.mockResolvedValue({ labels: [LABEL] });

    const { deliveries } = await service.labelsForDeliveries({ deliveryIds: ['b', 'a'] }, HEADERS);

    expect(deliveries).toEqual([
      { deliveryId: 'b', deliveryNumber: 'DLV-b', status: OutboundDeliveryLabelsStatusValues.UNBOOKED },
      {
        deliveryId: 'a',
        deliveryNumber: 'DLV-a',
        status: OutboundDeliveryLabelsStatusValues.READY,
        shipmentId: 'shipment-a',
        labels: [LABEL],
      },
    ]);
    expect(logistics.send).toHaveBeenCalledTimes(1);
  });

  it('asks again while the courier throttles, and takes the labels once it answers', async () => {
    const { service, logistics } = build({ a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }] });
    logistics.send.mockRejectedValueOnce(THROTTLED).mockResolvedValueOnce({ labels: [LABEL] });

    const { deliveries } = await service.labelsForDeliveries({ deliveryIds: ['a'] }, HEADERS);

    expect(deliveries[0].status).toBe(OutboundDeliveryLabelsStatusValues.READY);
    expect(logistics.send).toHaveBeenCalledTimes(2);
  });

  it('gives up as throttled after the last wait', async () => {
    const { service, logistics } = build({ a: [{ id: 'shipment-a', status: 'PICKUP_PENDING' }] });
    logistics.send.mockRejectedValue(THROTTLED);

    const { deliveries } = await service.labelsForDeliveries({ deliveryIds: ['a'] }, HEADERS);

    expect(deliveries[0].status).toBe(OutboundDeliveryLabelsStatusValues.THROTTLED);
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

    const { deliveries } = await service.labelsForDeliveries({ deliveryIds: ['a', 'b'] }, HEADERS);

    expect(deliveries.map((entry) => entry.status)).toEqual([
      OutboundDeliveryLabelsStatusValues.UNREADABLE,
      OutboundDeliveryLabelsStatusValues.UNREADABLE,
    ]);
    expect(logistics.send).toHaveBeenCalledTimes(2);
  });
});
