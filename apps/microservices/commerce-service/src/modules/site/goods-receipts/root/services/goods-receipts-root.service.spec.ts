import 'reflect-metadata';
import type { GoodsReceiptLotsDomainService } from '@domain/goods-receipt-lots/services/goods-receipt-lots.service';
import type { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import type { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import type { DeliverablePurchaseOrderItemsRepository } from '@domain/inbound-deliveries/repositories/deliverable-purchase-order-items.repository';
import {
  InboundDeliveriesDomainRepository,
  type InboundDeliveryRow,
} from '@domain/inbound-deliveries/repositories/inbound-deliveries.repository';
import type {
  DeliveryLineReceivability,
  InboundDeliveryLineLot,
  InboundDeliveryLinesDomainRepository,
} from '@domain/inbound-deliveries/repositories/inbound-delivery-lines.repository';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { GoodsReceiptsService } from './goods-receipts-root.service';

beforeAll(() => Logger.overrideLogger(false));

const delivery = (overrides: Partial<InboundDeliveryRow> = {}): InboundDeliveryRow =>
  ({
    id: 'del-1',
    deliveryNumber: 'IBD-1',
    legalEntityId: 'le-1',
    siteId: 'site-1',
    supplierId: 'sup-1',
    purchases: [],
    status: 'ARRIVED',
    source: 'ANNOUNCED',
    isEditable: true,
    draftGoodsReceiptId: null,
    canReceive: true,
    ...overrides,
  }) as InboundDeliveryRow;

const deliveryLine = (overrides: Partial<DeliveryLineReceivability> = {}): DeliveryLineReceivability => ({
  id: 'dl-1',
  purchaseOrderItemId: 'poi-1',
  purchasingOrganizationId: 'po-1',
  primaryUomQty: 100,
  inventoryItemId: 'item-1',
  uomId: 'uom-strip',
  poUomQty: 10,
  poPrimaryUomQty: 100,
  poFreePrimaryQty: 10,
  poCancelledPrimaryQty: 0,
  poReceivedPrimaryQty: 0,
  acceptedOnDeliveryPrimaryQty: 0,
  ...overrides,
});

function setup(
  row: InboundDeliveryRow,
  lines: DeliveryLineReceivability[],
  transitLots: InboundDeliveryLineLot[] = [],
) {
  const deliveriesRepository = new InboundDeliveriesDomainRepository({} as PrimaryDatabaseService);
  jest.spyOn(deliveriesRepository, 'findDetail').mockResolvedValue(row);
  const deliveriesService = new InboundDeliveriesDomainService(deliveriesRepository);
  const linesRepository = {
    findOnConfirmedOrders: jest.fn().mockResolvedValue(lines),
    findLineLots: jest.fn().mockResolvedValue(transitLots),
  };
  const deliveryLinesService = new InboundDeliveryLinesDomainService(
    linesRepository as unknown as InboundDeliveryLinesDomainRepository,
    {} as DeliverablePurchaseOrderItemsRepository,
    deliveriesService,
  );
  const createDraft = jest.fn().mockResolvedValue({ success: true, data: { id: 'gr-1', grNumber: 'GR-1' } });
  const findByReceiptId = jest
    .fn()
    .mockResolvedValue([
      { id: 'gri-1', siteId: 'site-1', inboundDeliveryLineId: 'dl-1', inventoryItemTracking: 'LOT' },
    ]);
  const addTransitLots = jest.fn();
  const service = new GoodsReceiptsService(
    { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService,
    { createDraft } as unknown as GoodsReceiptsDomainService,
    { findByReceiptId } as unknown as GoodsReceiptItemsDomainService,
    { addTransitLots } as unknown as GoodsReceiptLotsDomainService,
    deliveriesService,
    deliveryLinesService,
    { assertPurchasable: jest.fn() } as unknown as SupplierTermsDomainService,
    {} as PurchasesDomainRepository,
    {} as PurchaseOrdersDomainService,
    {} as PurchaseOrderingService,
  );
  return { service, createDraft, addTransitLots };
}

const dto = { inboundDeliveryId: 'del-1', receivedDate: '2026-11-10T10:00:00Z' };

describe('GoodsReceiptsService.createFromDelivery', () => {
  it('creates a draft of the delivery whose items are its open lines, each naming its delivery line', async () => {
    const { service, createDraft } = setup(delivery(), [
      deliveryLine(),
      deliveryLine({ id: 'dl-2', purchaseOrderItemId: 'poi-2', acceptedOnDeliveryPrimaryQty: 40 }),
      deliveryLine({ id: 'dl-3', purchaseOrderItemId: 'poi-3', acceptedOnDeliveryPrimaryQty: 100 }),
    ]);
    await service.createFromDelivery(dto, 'INR');
    expect(createDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        inboundDeliveryId: 'del-1',
        siteId: 'site-1',
        supplierId: 'sup-1',
        lines: [
          expect.objectContaining({ inboundDeliveryLineId: 'dl-1', receivedQty: 10, receivedPrimaryQty: 100 }),
          expect.objectContaining({ inboundDeliveryLineId: 'dl-2', receivedQty: 6, receivedPrimaryQty: 60 }),
        ],
      }),
    );
  });

  it("puts the lots a shipped delivery's stock is in on its lot-tracked items", async () => {
    const lot = {
      inboundDeliveryLineId: 'dl-1',
      lotNumber: 'B-1',
      manufacturingDate: null,
      expiryDate: '2027-06-30T00:00:00Z',
      mrp: 12000n,
      mrpCurrencyCode: 'INR',
      size: null,
    };
    const { service, addTransitLots } = setup(delivery({ source: 'SHIPPED' }), [deliveryLine()], [lot]);
    await service.createFromDelivery(dto, 'INR');
    expect(addTransitLots).toHaveBeenCalledWith({ id: 'gri-1', siteId: 'site-1', tracking: 'LOT' }, [lot], 'INR');
  });

  it('adds no lots to a delivery a supplier announced', async () => {
    const { service, addTransitLots } = setup(delivery(), [deliveryLine()]);
    await service.createFromDelivery(dto, 'INR');
    expect(addTransitLots).not.toHaveBeenCalled();
  });

  it('receives no more than the PO line still has open', async () => {
    const { service, createDraft } = setup(delivery(), [deliveryLine({ poReceivedPrimaryQty: 85 })]);
    await service.createFromDelivery(dto, 'INR');
    expect(createDraft.mock.calls[0][0].lines).toEqual([
      expect.objectContaining({ receivedQty: 2.5, receivedPrimaryQty: 25 }),
    ]);
  });

  it('refuses a received or cancelled delivery', async () => {
    for (const status of ['RECEIVED', 'CANCELLED'] as const) {
      const { service, createDraft } = setup(delivery({ status, isEditable: false }), [deliveryLine()]);
      await expect(service.createFromDelivery(dto, 'INR')).rejects.toMatchObject({
        response: expect.objectContaining({ label: 'Cannot Receive' }),
      });
      expect(createDraft).not.toHaveBeenCalled();
    }
  });

  it('refuses a delivery a purchase created', async () => {
    const { service } = setup(
      delivery({ source: 'GOODS_RECEIPT', purchases: [{ id: 'pur-1', purchaseNumber: 'PUR-1' }], isEditable: false }),
      [deliveryLine()],
    );
    await expect(service.createFromDelivery(dto, 'INR')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Receive' }),
    });
  });

  it('refuses a delivery that already has a draft receipt', async () => {
    const { service } = setup(delivery({ draftGoodsReceiptId: 'gr-draft' }), [deliveryLine()]);
    await expect(service.createFromDelivery(dto, 'INR')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Draft Receipt Exists' }),
    });
  });

  it('refuses a delivery with nothing left to receive on a confirmed order', async () => {
    const { service } = setup(delivery(), [deliveryLine({ acceptedOnDeliveryPrimaryQty: 100 })]);
    await expect(service.createFromDelivery(dto, 'INR')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing Left to Receive' }),
    });
  });
});
