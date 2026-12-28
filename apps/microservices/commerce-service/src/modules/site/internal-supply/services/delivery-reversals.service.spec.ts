import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import type { SalesCreditNotesDomainService } from '@domain/customer-billing/services/sales-credit-notes.service';
import type { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import type { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { InternalSupplyService } from './internal-supply.service';
import { OutboundDeliveryReversalsService } from './outbound-delivery-reversals.service';

beforeAll(() => Logger.overrideLogger(false));

const delivery = {
  id: 'od-1',
  deliveryNumber: 'DLV-00001',
  kind: 'INTERCOMPANY',
  receivingSiteId: 'site-kondapur',
};
const items = [{ id: 'di-1', purchaseOrderItemId: 'poi-1', packUomId: null, purchaseOrderId: 'po-1', quantity: 10 }];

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
  const deliverAgain = jest.fn();
  const markReversed = jest.fn();
  const service = new OutboundDeliveryReversalsService(
    { runInTransaction: (work: () => Promise<unknown>) => work() } as unknown as PrimaryDatabaseService,
    {
      findReversibleOrThrow: jest.fn().mockResolvedValue(delivery),
      findTransferTermsOrThrow: jest.fn().mockResolvedValue({
        buyerLegalEntityId: 'le-retail',
        invoiceExpected,
        fiscalYearStartMonth: 4,
      }),
      findItemRows: jest.fn().mockResolvedValue(items),
      markReversed,
    } as unknown as OutboundDeliveriesDomainService,
    {
      findShippedStock: jest.fn().mockResolvedValue([
        {
          deliveryItemId: 'di-1',
          inventoryItemId: 'item-1',
          uomId: 'uom-tab',
          tracking: 'LOT',
          quantId: 'q-1',
          quantity: 10,
          lotId: 'lot-1',
          supplierId: 'sup-1',
          unitCost: 800n,
          packQty: null,
        },
      ]),
    } as unknown as DeliveryAllocationsDomainRepository,
    { deliverAgain } as unknown as InternalSupplyService,
    { adjustQuantScoped, createQuantScoped } as unknown as InventoryItemQuantsDomainService,
    {
      findQuantForUpdate: jest
        .fn()
        .mockResolvedValue({ id: 'transit-1', inventoryItemId: 'item-1', quantity: 10, packQty: null, lotId: 'lot-1' }),
    } as unknown as InventoryItemQuantsDomainRepository,
    { createEntry: jest.fn() } as unknown as InventoryItemLedgerDomainService,
    {
      findDetailByOutboundDeliveryOrThrow: jest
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
        { id: 'line-1', lineType: 'ITEM', outboundDeliveryItemId: 'di-1', stockQty: '10.000', taxableValue: 10000n },
        { id: 'line-2', lineType: 'CHARGE', outboundDeliveryItemId: null, stockQty: null, taxableValue: 500n },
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
    { applyReturn: jest.fn().mockResolvedValue(8000n) } as unknown as ItemValuationDomainService,
  );
  return {
    service,
    cancelShipped,
    adjustQuantScoped,
    createQuantScoped,
    createCreditNote,
    createIntercompanyCreditNote,
    deliverAgain,
    markReversed,
  };
}

const input = { deliveryId: 'od-1', returnLocationId: 'loc-store' };

describe('OutboundDeliveryReversalsService', () => {
  it('takes a billed delivery back: stock returns, transit empties, both invoices are credited, it goes again', async () => {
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
    expect(mocks.markReversed).toHaveBeenCalled();
    expect(mocks.deliverAgain).toHaveBeenCalledWith(delivery, items);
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
