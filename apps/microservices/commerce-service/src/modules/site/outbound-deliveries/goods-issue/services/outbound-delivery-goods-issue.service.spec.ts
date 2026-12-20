import 'reflect-metadata';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { OutboundDelivery } from '@/db/schema';
import type { InternalShipmentsService } from '@/modules/site/internal-supply/services/internal-shipments.service';
import type { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import type { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';
import { OutboundDeliveryGoodsIssueService } from './outbound-delivery-goods-issue.service';
import type { ShopBillingService } from './shop-billing.service';

const siteAddress = { countryCode: 'IN', line1: '1 Main Road' };

function setup(delivery: OutboundDelivery, shortfalls: { item: object; shipped: number; left: number }[]) {
  const deliveries = {
    recordGoodsIssue: jest.fn(),
    closeShort: jest.fn().mockResolvedValue(shortfalls),
    findRowOrThrow: jest.fn().mockResolvedValue(delivery),
    findOrderIds: jest.fn().mockResolvedValue(['order-1']),
  };
  const orders = { findRowOrThrow: jest.fn().mockResolvedValue({ id: 'order-1' }), applyGoodsIssue: jest.fn() };
  const billing = { bill: jest.fn() };
  const shipments = { ship: jest.fn() };
  const supply = { recordIntercompanyGoodsIssue: jest.fn(), deliverRest: jest.fn() };
  const documents = { assertCarried: jest.fn().mockResolvedValue(null) };
  const service = new OutboundDeliveryGoodsIssueService(
    deliveries as unknown as OutboundDeliveriesDomainService,
    orders as unknown as OrdersDomainService,
    billing as unknown as ShopBillingService,
    shipments as unknown as InternalShipmentsService,
    supply as unknown as InternalSupplyService,
    documents as unknown as TransportDocumentsService,
  );
  return { service, orders, billing, shipments, supply };
}

describe('OutboundDeliveryGoodsIssueService', () => {
  it('bills a sale and tells its order what went, the rest cancelled', async () => {
    const sale = { id: 'delivery-1', kind: 'SALE', shipmentStatus: 'IN_TRANSIT' } as OutboundDelivery;
    const { service, orders, billing, shipments } = setup(sale, [
      { item: { orderItemId: 'line-1' }, shipped: 1, left: 1 },
    ]);
    await service.record(sale, 'shipment-1', siteAddress);
    expect(billing.bill).toHaveBeenCalledWith({ id: 'order-1' }, sale, siteAddress);
    expect(orders.applyGoodsIssue).toHaveBeenCalledWith('order-1', new Map([['line-1', 1]]), {
      cancelRest: true,
      handedToCustomer: false,
    });
    expect(shipments.ship).not.toHaveBeenCalled();
  });

  it('sends a transfer into transit and puts what stayed behind on the next delivery', async () => {
    const transfer = { id: 'delivery-2', kind: 'TRANSFER', shipmentStatus: 'IN_TRANSIT' } as OutboundDelivery;
    const shortfalls = [{ item: { purchaseOrderItemId: 'po-line-1' }, shipped: 6, left: 4 }];
    const { service, shipments, supply, billing } = setup(transfer, shortfalls);
    await service.record(transfer, null, siteAddress);
    expect(shipments.ship).toHaveBeenCalledWith(transfer);
    expect(supply.recordIntercompanyGoodsIssue).not.toHaveBeenCalled();
    expect(supply.deliverRest).toHaveBeenCalledWith(transfer, shortfalls);
    expect(billing.bill).not.toHaveBeenCalled();
  });
});
