import 'reflect-metadata';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { type PurchaseOrderStatus, PurchaseOrderStatusValues } from '@/db/schema';
import type { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import type { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchaseOrdersReceiptsService } from './purchase-orders-receipts.service';

beforeAll(() => Logger.overrideLogger(false));

const order = (status: PurchaseOrderStatus): PurchaseOrderRow =>
  ({
    id: 'po-1',
    poNumber: 'PO-1',
    status,
    siteId: 'site-1',
    supplierId: 'sup-1',
    purchasingOrganizationId: 'pog-1',
    legalEntityId: 'le-1',
    purchases: [],
  }) as unknown as PurchaseOrderRow;

const lines = [{ id: 'poi-1' }, { id: 'poi-2' }] as PurchaseOrderItemRow[];

const dto = { id: 'po-1', receivedDate: '2026-11-20T10:00:00.000Z' };

function setup(status: PurchaseOrderStatus) {
  const remaining = new Map([['poi-1', 5]]);
  const purchaseOrdersService = { findDetailOrThrow: jest.fn().mockResolvedValue(order(status)) };
  const purchaseOrderItemsService = { findRowsByPurchaseOrderIds: jest.fn().mockResolvedValue(lines) };
  const deliveryLinesService = { findRemainingToDeliver: jest.fn().mockResolvedValue(remaining) };
  const supplierTermsService = { assertPurchasable: jest.fn().mockResolvedValue(undefined) };
  const orderingService = {
    receiveOpenLines: jest.fn().mockResolvedValue({ success: true, data: { id: 'gr-1', grNumber: 'GR-1' } }),
  };
  const progressService = { notifyOrderLines: jest.fn().mockResolvedValue(undefined) };
  const database = { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) };
  const service = new PurchaseOrdersReceiptsService(
    database as unknown as PrimaryDatabaseService,
    purchaseOrdersService as unknown as PurchaseOrdersDomainService,
    purchaseOrderItemsService as unknown as PurchaseOrderItemsDomainService,
    deliveryLinesService as unknown as InboundDeliveryLinesDomainService,
    supplierTermsService as unknown as SupplierTermsDomainService,
    orderingService as unknown as PurchaseOrderingService,
    progressService as unknown as PurchaseProgressService,
  );
  return { service, remaining, orderingService, progressService };
}

describe('PurchaseOrdersReceiptsService.receive', () => {
  it('drafts a receipt of the confirmed PO open lines and tells its purchases', async () => {
    const { service, remaining, orderingService, progressService } = setup(PurchaseOrderStatusValues.CONFIRMED);

    const result = await service.receive(dto);

    expect(orderingService.receiveOpenLines).toHaveBeenCalledWith(
      expect.objectContaining({ siteId: 'site-1', supplierId: 'sup-1' }),
      lines,
      remaining,
      dto,
    );
    expect(progressService.notifyOrderLines).toHaveBeenCalledWith(['poi-1', 'poi-2']);
    expect(result.data).toEqual({ id: 'gr-1', grNumber: 'GR-1' });
  });

  it('refuses a PO that is not confirmed', async () => {
    const { service, orderingService } = setup(PurchaseOrderStatusValues.SENT);

    await expect(service.receive(dto)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Cannot Receive' }),
    });
    expect(orderingService.receiveOpenLines).not.toHaveBeenCalled();
  });
});
