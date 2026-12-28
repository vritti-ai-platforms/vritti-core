import type { PurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-response.dto';
import type { PurchaseOrderResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import type { ConfigService } from '@nestjs/config';
import type { NatsClientService } from '@vritti/api-sdk/nats';
import type { SiteDomainService } from '@/modules/domain/site/services/site.service';
import type { SiteTaxContextService } from '@/owner-names/site-tax-context.service';
import {
  buildPurchaseOrderEmailText,
  type PurchaseOrderEmailData,
  type SupplierEmailData,
} from '../templates/purchase-order.email';
import { PurchaseOrderDocumentsService } from './purchase-order-documents.service';
import { PurchaseOrderSupplyTotalsService } from './purchase-order-supply-totals.service';

const zero = { currency: 'INR', value: '0.00' };

const po = {
  id: 'po-1',
  siteId: 'site-outlet',
  supplyingSiteId: 'site-warehouse',
  poNumber: 'PO-0001',
  status: 'DRAFT',
  orderDate: '2026-12-28',
  latestExpectedDeliveryDate: '2026-12-30',
  notes: null,
  totalAmount: zero,
} as unknown as PurchaseOrderResponseDto;

const items = [
  { inventoryItemId: 'item-1', inventoryItemName: 'Blue Pen', uomQty: 100, unitPrice: zero, totalPrice: zero },
] as unknown as PurchaseOrderItemResponseDto[];

describe('PurchaseOrderDocumentsService.renderPdf', () => {
  const service = new PurchaseOrderDocumentsService(
    { send: jest.fn().mockResolvedValue({ name: 'Acme', email: null }) } as unknown as NatsClientService,
    { get: () => 'set' } as unknown as ConfigService,
    { findById: jest.fn().mockResolvedValue({ name: 'North Outlet' }) } as unknown as SiteDomainService,
  );

  it.each([true, false])('draws an order, without an invoice: %s', async (withoutInvoice) => {
    const { buffer, filename } = await service.renderPdf(po, items, withoutInvoice);
    expect(filename).toBe('PO-0001.pdf');
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });
});

describe('buildPurchaseOrderEmailText', () => {
  it('names no price where no invoice follows', () => {
    const text = buildPurchaseOrderEmailText(
      {
        ...po,
        withoutInvoice: true,
        totalAmount: null,
        items: items.map((item) => ({ ...item, unitPrice: null, totalPrice: null })),
      } as PurchaseOrderEmailData,
      { name: 'Acme' } as SupplierEmailData,
    );
    expect(text).toContain('Total Amount: No invoice');
    expect(text).not.toContain('0.00');
  });
});

describe('PurchaseOrderSupplyTotalsService.withSupplyTotals', () => {
  function setup(answer: unknown[]) {
    const send = jest.fn().mockResolvedValue(answer);
    const require = jest.fn().mockResolvedValue(new Map([['site-outlet', { siteId: 'site-outlet' }]]));
    const service = new PurchaseOrderSupplyTotalsService(
      { send } as unknown as NatsClientService,
      { require } as unknown as SiteTaxContextService,
    );
    return { service, send };
  }
  const outside = { id: 'po-2', siteId: 'site-outlet', supplyingSiteId: null };

  it('asks once, only for the orders to our own sites', async () => {
    const total = { kind: 'COST', totalCost: { currency: 'INR', value: '44.00' } };
    const { service, send } = setup([{ purchaseOrderId: 'po-1', total }]);
    const rows = await service.withSupplyTotals('org-1', 'po.purchaseOrders.supplyTotals', [outside, po]);
    expect(rows.map((row) => row.supplyTotal)).toEqual([{ kind: 'PRICED' }, total]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('commerce', 'po.purchaseOrders.supplyTotals', {
      orders: [{ id: 'po-1', siteId: 'site-outlet', supplyingSiteId: 'site-warehouse' }],
      siteTaxContexts: [{ siteId: 'site-outlet' }],
    });
  });

  it('asks nothing when every order is to an outside supplier', async () => {
    const { service, send } = setup([]);
    await expect(service.isWithoutInvoice('org-1', 'site.purchaseOrders.supplyTotals', outside)).resolves.toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
