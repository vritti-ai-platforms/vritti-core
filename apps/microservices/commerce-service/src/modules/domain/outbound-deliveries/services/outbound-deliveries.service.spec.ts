import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { OutboundDelivery } from '@/db/schema';
import type { OutboundDeliveriesDomainRepository } from '../repositories/outbound-deliveries.repository';
import { OutboundDeliveriesDomainService } from './outbound-deliveries.service';

beforeAll(() => Logger.overrideLogger(false));

const waiting = {
  id: 'delivery-1',
  deliveryNumber: 'DLV-1',
  status: 'WAITING',
  shipmentStatus: null,
} as OutboundDelivery;

function setup(items: { id: string; quantity: number; fulfilledQuantity: number }[]) {
  const repository = {
    findItemRows: jest.fn().mockResolvedValue(items),
    updateItem: jest.fn(),
    deleteItems: jest.fn(),
    update: jest.fn(),
  };
  const service = new OutboundDeliveriesDomainService(repository as unknown as OutboundDeliveriesDomainRepository);
  return { service, repository };
}

describe('OutboundDeliveriesDomainService', () => {
  it('cuts each line down to what it packed as it leaves, dropping lines that packed nothing', async () => {
    const { service, repository } = setup([
      { id: 'line-1', quantity: 10, fulfilledQuantity: 6 },
      { id: 'line-2', quantity: 4, fulfilledQuantity: 4 },
      { id: 'line-3', quantity: 2, fulfilledQuantity: 0 },
    ]);
    const shortfalls = await service.closeShort(waiting);
    expect(repository.updateItem).toHaveBeenCalledTimes(1);
    expect(repository.updateItem).toHaveBeenCalledWith('line-1', { quantity: 6 });
    expect(repository.deleteItems).toHaveBeenCalledWith(['line-3']);
    expect(shortfalls.map(({ shipped, left }) => ({ shipped, left }))).toEqual([
      { shipped: 6, left: 4 },
      { shipped: 4, left: 0 },
      { shipped: 0, left: 2 },
    ]);
  });

  it('follows changed quantities while it waits and cancels it once it carries nothing', async () => {
    const { service, repository } = setup([{ id: 'line-1', quantity: 5, fulfilledQuantity: 0 }]);
    await expect(service.followQuantities(waiting, new Map([['line-1', 3]]))).resolves.toBe(true);
    expect(repository.updateItem).toHaveBeenCalledWith('line-1', {
      quantity: 3,
      allocatedQuantity: 0,
      fulfilledQuantity: 0,
    });

    await expect(service.followQuantities(waiting, new Map([['line-1', 0]]))).resolves.toBe(false);
    expect(repository.update).toHaveBeenCalledWith('delivery-1', expect.objectContaining({ status: 'CANCELLED' }));
  });

  it('refuses to change what a delivery being packed carries', async () => {
    const { service } = setup([]);
    await expect(
      service.followQuantities({ ...waiting, status: 'PACKING' }, new Map([['line-1', 1]])),
    ).rejects.toMatchObject({ status: 409 });
  });
});
