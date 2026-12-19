import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import type { SalesCreditNotesDomainService } from '@domain/customer-billing/services/sales-credit-notes.service';
import type { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { OrderAllocationsDomainService } from '@domain/order-allocations/services/order-allocations.service';
import type { OrderDeliveriesDomainService } from '@domain/order-deliveries/services/order-deliveries.service';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import type { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { DeliveryReversalsService } from './delivery-reversals.service';

beforeAll(() => Logger.overrideLogger(false));

const order = {
  id: 'order-1',
  orderNumber: 'ORD-00001',
  type: 'B2B',
  status: 'FULFILLED',
  purchaseOrderId: 'po-1',
};

function setup(invoiceExpected: boolean, goodsReceiptCount = 0) {
  const cancelShipped = jest.fn(async (delivery: { goodsReceiptCount: number }) => {
    if (delivery.goodsReceiptCount > 0) throw new Error('Being Received');
  });
  const adjustQuantScoped = jest.fn();
  const createQuantScoped = jest.fn().mockResolvedValue({ quant: { id: 'q-back' } });
  const createCreditNote = jest.fn().mockResolvedValue({
    id: 'cn-1',
    invoiceNumber: 'CN/2026-27/00001',
    subtotal: 10000n,
    taxAmount: 1200n,
    totalAmount: 11200n,
    lines: [
      {
        correctsLineId: 'line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-tab',
        stockQty: '10',
        unitPrice: 1000n,
        taxableValue: 10000n,
        taxAmount: 1200n,
      },
    ],
  });
  const createIntercompanyCreditNote = jest.fn().mockResolvedValue({ id: 'sb-cn-1' });
  const reopenTakenBack = jest.fn().mockResolvedValue(true);
  const markReversed = jest.fn();
  const allocate = jest.fn();
  const service = new DeliveryReversalsService(
    { runInTransaction: (work: () => Promise<unknown>) => work() } as unknown as PrimaryDatabaseService,
    {
      findRowOrThrow: jest.fn().mockResolvedValue(order),
      findB2bTermsOrThrow: jest.fn().mockResolvedValue({
        buyerSiteId: 'site-kondapur',
        buyerLegalEntityId: 'le-retail',
        invoiceExpected,
        fiscalYearStartMonth: 4,
      }),
      findShippedStock: jest.fn().mockResolvedValue([
        {
          orderItemId: 'oi-1',
          inventoryItemId: 'item-1',
          uomId: 'uom-tab',
          tracking: 'LOT',
          quantId: 'q-1',
          quantity: 10,
          lotId: 'lot-1',
          supplierId: 'sup-1',
          unitCost: 800n,
        },
      ]),
      findItemRows: jest.fn().mockResolvedValue([{ id: 'oi-1', purchaseOrderItemId: 'poi-1' }]),
      reopenTakenBack,
    } as unknown as OrdersDomainService,
    {
      findReversibleOrThrow: jest.fn().mockResolvedValue({ id: 'od-1', deliveryNumber: 'DLV-00001' }),
      markReversed,
    } as unknown as OrderDeliveriesDomainService,
    { allocate } as unknown as OrderAllocationsDomainService,
    { adjustQuantScoped, createQuantScoped } as unknown as InventoryItemQuantsDomainService,
    {
      findQuantForUpdate: jest
        .fn()
        .mockResolvedValue({ id: 'transit-1', inventoryItemId: 'item-1', quantity: 10, lotId: 'lot-1' }),
    } as unknown as InventoryItemQuantsDomainRepository,
    { createEntry: jest.fn() } as unknown as InventoryItemLedgerDomainService,
    {
      findDetailByOrderDeliveryOrThrow: jest
        .fn()
        .mockResolvedValue({ id: 'ind-1', deliveryNumber: 'IND-1', goodsReceiptCount }),
      cancelShipped,
    } as unknown as InboundDeliveriesDomainService,
    {
      findDeliveryLineQuants: jest
        .fn()
        .mockResolvedValue([{ inboundDeliveryLineId: 'il-1', transitQuantId: 'transit-1' }]),
    } as unknown as InboundDeliveryLinesDomainService,
    {
      requireInvoiceOfDelivery: jest.fn().mockResolvedValue({ id: 'inv-1', invoiceNumber: 'IN/2026-27/00001' }),
      findLines: jest.fn().mockResolvedValue([
        { id: 'line-1', lineType: 'ITEM', orderItemId: 'oi-1', stockQty: '10.000', taxableValue: 10000n },
        { id: 'line-2', lineType: 'CHARGE', orderItemId: null, stockQty: null, taxableValue: 500n },
      ]),
    } as unknown as CustomerBillingDomainService,
    { create: createCreditNote } as unknown as SalesCreditNotesDomainService,
    { syncProgress: jest.fn() } as unknown as PurchaseOrdersDomainService,
    { applyInvoicing: jest.fn() } as unknown as PurchaseOrderItemsDomainService,
    {
      findIntercompanyByCustomerBilling: jest.fn().mockResolvedValue({ id: 'sb-1', currencyCode: 'INR' }),
      createIntercompanyCreditNote,
      findInvoicingMoves: jest.fn().mockResolvedValue([]),
    } as unknown as SupplierBillingDomainService,
    { sync: jest.fn() } as unknown as SupplierBillingHoldsDomainService,
    { refreshPaymentStatus: jest.fn() } as unknown as SupplierBillingPaymentsDomainService,
    { runAtSite: (_site: unknown, work: () => Promise<unknown>) => work() } as unknown as SiteWorkspacesDomainService,
  );
  return {
    service,
    cancelShipped,
    adjustQuantScoped,
    createQuantScoped,
    createCreditNote,
    createIntercompanyCreditNote,
    reopenTakenBack,
    markReversed,
    allocate,
  };
}

const input = { orderId: 'order-1', orderDeliveryId: 'od-1', returnLocationId: 'loc-store' };

describe('DeliveryReversalsService', () => {
  it('takes a billed delivery back: stock returns, transit empties, both invoices are credited, the order waits', async () => {
    const mocks = setup(true);
    await mocks.service.reverse(input, 'user-1', 'INR');

    expect(mocks.createCreditNote).toHaveBeenCalledWith(
      expect.objectContaining({
        correctsInvoiceId: 'inv-1',
        fiscalYearStartMonth: 4,
        lines: [{ correctsLineId: 'line-1', stockQty: '10.000', taxableValue: 10000n }],
      }),
    );
    expect(mocks.cancelShipped).toHaveBeenCalled();
    expect(mocks.adjustQuantScoped).toHaveBeenCalledWith('transit-1', { tracking: 'LOT', delta: -10 });
    expect(mocks.createIntercompanyCreditNote).toHaveBeenCalledWith(
      expect.objectContaining({
        correctsBillingId: 'sb-1',
        customerBillingId: 'cn-1',
        lines: [expect.objectContaining({ purchaseOrderItemId: 'poi-1', primaryQty: '10' })],
      }),
    );
    expect(mocks.createQuantScoped).toHaveBeenCalledWith(
      expect.objectContaining({ locationId: 'loc-store', quantity: 10, unitCost: 800n, lotId: 'lot-1' }),
    );
    expect(mocks.reopenTakenBack).toHaveBeenCalledWith(order, new Map([['oi-1', 10]]));
    expect(mocks.markReversed).toHaveBeenCalled();
    expect(mocks.allocate).toHaveBeenCalledWith('order-1');
  });

  it('credits nothing for a transfer no invoice followed', async () => {
    const mocks = setup(false);
    await mocks.service.reverse(input, 'user-1', 'INR');
    expect(mocks.createCreditNote).not.toHaveBeenCalled();
    expect(mocks.createIntercompanyCreditNote).not.toHaveBeenCalled();
    expect(mocks.createQuantScoped).toHaveBeenCalled();
  });

  it('is refused once the receiving site started receiving it', async () => {
    const mocks = setup(true, 1);
    await expect(mocks.service.reverse(input, 'user-1', 'INR')).rejects.toThrow('Being Received');
    expect(mocks.createQuantScoped).not.toHaveBeenCalled();
  });
});
