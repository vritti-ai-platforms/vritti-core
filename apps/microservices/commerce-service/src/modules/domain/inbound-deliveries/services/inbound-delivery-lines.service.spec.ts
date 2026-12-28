import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type {
  DeliverablePurchaseOrderItem,
  DeliverablePurchaseOrderItemsRepository,
} from '../repositories/deliverable-purchase-order-items.repository';
import type { InboundDeliveriesDomainRepository } from '../repositories/inbound-deliveries.repository';
import type { InboundDeliveryLinesDomainRepository } from '../repositories/inbound-delivery-lines.repository';
import { InboundDeliveriesDomainService } from './inbound-deliveries.service';
import { type DeliveryTarget, InboundDeliveryLinesDomainService } from './inbound-delivery-lines.service';

beforeAll(() => Logger.overrideLogger(false));

const target: DeliveryTarget = { id: 'del-1', deliveryNumber: 'IBD-1', supplierId: 'sup-1', siteId: 'site-1' };

const item = (overrides: Partial<DeliverablePurchaseOrderItem> = {}): DeliverablePurchaseOrderItem => ({
  id: 'poi-1',
  purchaseOrderId: 'po-1',
  poNumber: 'PO-1',
  poStatus: 'CONFIRMED',
  poReceiptStatus: 'NOT_RECEIVED',
  supplierId: 'sup-1',
  siteId: 'site-1',
  inventoryItemName: 'Paracetamol',
  uomId: 'uom-strip',
  uomQty: 10,
  primaryUomQty: 100,
  remainingPrimaryQty: 100,
  isOnDelivery: false,
  ...overrides,
});

function setup(items: DeliverablePurchaseOrderItem[], line?: unknown) {
  const deliverable = { findForDelivery: jest.fn().mockResolvedValue(items) };
  const lines = { findOnDelivery: jest.fn().mockResolvedValue(line) };
  return new InboundDeliveryLinesDomainService(
    lines as unknown as InboundDeliveryLinesDomainRepository,
    deliverable as unknown as DeliverablePurchaseOrderItemsRepository,
    new InboundDeliveriesDomainService({} as InboundDeliveriesDomainRepository),
  );
}

const rejectsWith = (label: string, message: string) => ({
  response: expect.objectContaining({ label, errors: [{ field: 'lines', message }] }),
});

describe('InboundDeliveryLinesDomainService.findDeliverableOrThrow', () => {
  it('returns PO lines of the delivery supplier and site on open confirmed orders', async () => {
    await expect(setup([item()]).findDeliverableOrThrow(target, ['poi-1'])).resolves.toEqual([item()]);
  });

  it('reports a PO line out of reach', async () => {
    await expect(setup([]).findDeliverableOrThrow(target, ['poi-1'])).rejects.toMatchObject(
      expect.objectContaining({
        status: 404,
        ...rejectsWith('Purchase Order Line Not Found', 'Unknown purchase order line'),
      }),
    );
  });

  it('refuses a PO line of another supplier or site', async () => {
    await expect(
      setup([item({ supplierId: 'sup-2' })]).findDeliverableOrThrow(target, ['poi-1']),
    ).rejects.toMatchObject(rejectsWith('Different Supplier', 'Another supplier'));
    await expect(setup([item({ siteId: 'site-2' })]).findDeliverableOrThrow(target, ['poi-1'])).rejects.toMatchObject(
      rejectsWith('Different Site', 'Another site'),
    );
  });

  it('refuses a PO line on an order not confirmed or already received', async () => {
    await expect(setup([item({ poStatus: 'SENT' })]).findDeliverableOrThrow(target, ['poi-1'])).rejects.toMatchObject(
      rejectsWith('Purchase Order Not Confirmed', 'Order is SENT'),
    );
    await expect(
      setup([item({ poReceiptStatus: 'RECEIVED' })]).findDeliverableOrThrow(target, ['poi-1']),
    ).rejects.toMatchObject(rejectsWith('Purchase Order Received', 'Order fully received'));
  });

  it('refuses a PO line already on the delivery', async () => {
    await expect(setup([item({ isOnDelivery: true })]).findDeliverableOrThrow(target, ['poi-1'])).rejects.toMatchObject(
      rejectsWith('Already on Delivery', 'Already on this delivery'),
    );
  });
});

describe('InboundDeliveryLinesDomainService.findOnDeliveryOrThrow', () => {
  it('reports a line that is not on the delivery', async () => {
    await expect(setup([]).findOnDeliveryOrThrow('del-1', 'line-1')).rejects.toMatchObject({ status: 404 });
  });
});

describe('InboundDeliveryLinesDomainService.findForSelectDeliverable', () => {
  const page = {
    options: [
      {
        value: 'poi-1',
        label: 'Paracetamol',
        additionals: { deliverablePrimaryQty: '25', uomQty: '10', primaryUomQty: '100' },
      },
    ],
    hasMore: false,
  };

  function selectSetup() {
    const deliverable = { findForSelectOptions: jest.fn().mockResolvedValue(page) };
    return new InboundDeliveryLinesDomainService(
      {} as InboundDeliveryLinesDomainRepository,
      deliverable as unknown as DeliverablePurchaseOrderItemsRepository,
      new InboundDeliveriesDomainService({} as InboundDeliveriesDomainRepository),
    );
  }

  it('works out deliverableQty in the line unit when asked for it with its inputs', async () => {
    const { options } = await selectSetup().findForSelectDeliverable('del-1', {
      additionalKeys: 'deliverablePrimaryQty,uomQty,primaryUomQty,deliverableQty',
    });
    expect(options[0].additionals).toMatchObject({ deliverableQty: 2.5 });
  });

  it('leaves deliverableQty out when not asked for', async () => {
    const { options } = await selectSetup().findForSelectDeliverable('del-1', { additionalKeys: 'uomQty' });
    expect(options[0].additionals).not.toHaveProperty('deliverableQty');
  });
});
