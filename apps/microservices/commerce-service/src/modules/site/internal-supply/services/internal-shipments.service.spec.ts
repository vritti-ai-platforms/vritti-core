import 'reflect-metadata';
import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import type { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { LocationsDomainService } from '@domain/locations/services/locations.service';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import type { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { Logger } from '@nestjs/common';
import type { B2bOrderTerms, Order, OrderDelivery } from '@/db/schema';
import { InternalShipmentsService } from './internal-shipments.service';

beforeAll(() => Logger.overrideLogger(false));

const order = {
  id: 'order-1',
  orderNumber: 'ORD-00010',
  siteId: 'site-medchal',
  legalEntityId: 'le-a',
  partyId: 'party-le',
  purchaseOrderId: 'po-1',
  currencyCode: 'INR',
  shipmentAddress: { countryCode: 'IN', line1: 'MG Road' },
} as Order;

const delivery = {
  id: 'delivery-1',
  deliveryNumber: 'DLV-00001',
  handedOverAt: new Date('2026-12-19T06:00:00Z'),
} as OrderDelivery;

const terms = (overrides: Partial<B2bOrderTerms> = {}): B2bOrderTerms => ({
  orderId: 'order-1',
  organizationId: 'org-1',
  purchaseOrderNumber: 'PO-00001',
  buyerSiteId: 'site-benz',
  buyerLegalEntityId: 'le-a',
  sellerRegistrationId: 'reg-ts',
  buyerRegistrationId: 'reg-ts',
  sellerAddress: { countryCode: 'IN', line1: 'Medchal' },
  fiscalYearStartMonth: 4,
  invoiceExpected: false,
  transferMarkupPercent: null,
  paymentTermId: null,
  ...overrides,
});

function setup(orderTerms: B2bOrderTerms) {
  const ordersService = {
    findB2bTermsOrThrow: jest.fn().mockResolvedValue(orderTerms),
    findItemRows: jest.fn().mockResolvedValue([{ id: 'order-line-1', purchaseOrderItemId: 'po-line-1' }]),
    findShippedStock: jest.fn().mockResolvedValue([
      {
        orderItemId: 'order-line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-tab',
        tracking: 'LOT',
        quantId: 'q-1',
        quantity: 20,
        lotId: 'lot-1',
        supplierId: 'sup-1',
        unitCost: 100n,
      },
      {
        orderItemId: 'order-line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-tab',
        tracking: 'LOT',
        quantId: 'q-2',
        quantity: 10,
        lotId: 'lot-2',
        supplierId: 'sup-1',
        unitCost: 130n,
      },
    ]),
  };
  const purchaseOrdersService = {
    findDetailOrThrow: jest
      .fn()
      .mockResolvedValue({ id: 'po-1', poNumber: 'PO-0001', siteId: 'site-benz', supplierId: 'sup-wh' }),
    syncTotalAmount: jest.fn(),
    syncProgress: jest.fn(),
  };
  const poItems = {
    findRowsByPurchaseOrderIds: jest.fn().mockResolvedValue([{ id: 'po-line-1', uomQty: 3, primaryUomQty: 30 }]),
    applyInvoicing: jest.fn(),
    setBilledPrices: jest.fn(),
  };
  let quantSeq = 0;
  const quantsService = {
    createQuantScoped: jest.fn().mockImplementation(() => Promise.resolve({ quant: { id: `transit-${++quantSeq}` } })),
  };
  const inbound = {
    createShipped: jest.fn().mockResolvedValue({ id: 'inbound-1', deliveryNumber: 'IBD-1', source: 'SHIPPED' }),
  };
  const inboundLines = {
    addForPurchase: jest.fn().mockResolvedValue([{ id: 'inbound-line-1', purchaseOrderItemId: 'po-line-1' }]),
    addLineQuants: jest.fn(),
  };
  const customerBilling = {
    createForB2bDelivery: jest.fn().mockResolvedValue({
      id: 'cb-1',
      invoiceNumber: 'IN/26-27/00001',
      subtotal: 3630n,
      taxAmount: 182n,
      totalAmount: 3812n,
      lines: [{ orderItemId: 'order-line-1', unitPrice: 121n, taxableValue: 3630n, taxAmount: 182n }],
    }),
  };
  const supplierBilling = {
    createIntercompany: jest.fn().mockResolvedValue({ id: 'sb-1' }),
    findInvoicingMoves: jest.fn().mockResolvedValue([]),
  };
  const service = new InternalShipmentsService(
    ordersService as unknown as OrdersDomainService,
    purchaseOrdersService as unknown as PurchaseOrdersDomainService,
    poItems as unknown as PurchaseOrderItemsDomainService,
    quantsService as unknown as InventoryItemQuantsDomainService,
    { createEntry: jest.fn() } as unknown as InventoryItemLedgerDomainService,
    { findOrCreateTransit: jest.fn().mockResolvedValue('loc-transit') } as unknown as LocationsDomainService,
    inbound as unknown as InboundDeliveriesDomainService,
    inboundLines as unknown as InboundDeliveryLinesDomainService,
    customerBilling as unknown as CustomerBillingDomainService,
    supplierBilling as unknown as SupplierBillingDomainService,
    { sync: jest.fn() } as unknown as SupplierBillingHoldsDomainService,
    { findByIdOrThrow: jest.fn().mockResolvedValue({ id: 'term-30' }) } as unknown as PaymentTermsDomainService,
    { findFinalDueDate: jest.fn().mockResolvedValue('2027-01-18') } as unknown as PaymentTermRulesDomainService,
    {
      runAtSite: jest.fn((_site: unknown, work: () => Promise<unknown>) => work()),
    } as unknown as SiteWorkspacesDomainService,
  );
  return { service, quantsService, inbound, inboundLines, customerBilling, supplierBilling };
}

describe('InternalShipmentsService.ship', () => {
  it('puts each quant in transit at its cost on an inbound delivery of the PO, billing nothing on one registration', async () => {
    const { service, quantsService, inbound, inboundLines, customerBilling } = setup(terms());
    await service.ship(order, delivery);
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith(
      expect.objectContaining({
        locationId: 'loc-transit',
        quantity: 20,
        unitCost: 100n,
        lotId: 'lot-1',
        tracking: 'LOT',
      }),
    );
    expect(inbound.createShipped).toHaveBeenCalledWith(
      expect.objectContaining({
        supplierId: 'sup-wh',
        siteId: 'site-benz',
        orderDeliveryId: 'delivery-1',
        supplierDeliveryNoteNumber: 'DLV-00001',
      }),
    );
    // 30 tablets in a PO unit of 10 tablets
    expect(inboundLines.addForPurchase).toHaveBeenCalledWith(expect.anything(), [
      { purchaseOrderItemId: 'po-line-1', quantity: 3, primaryUomQty: 30 },
    ]);
    expect(inboundLines.addLineQuants).toHaveBeenCalledWith([
      { inboundDeliveryLineId: 'inbound-line-1', transitQuantId: 'transit-1', quantity: 20 },
      { inboundDeliveryLineId: 'inbound-line-1', transitQuantId: 'transit-2', quantity: 10 },
    ]);
    expect(customerBilling.createForB2bDelivery).not.toHaveBeenCalled();
  });

  it('marks each quant up to another company and bills both sides under the term', async () => {
    const { service, quantsService, customerBilling, supplierBilling } = setup(
      terms({
        buyerLegalEntityId: 'le-b',
        buyerRegistrationId: 'reg-ap',
        invoiceExpected: true,
        transferMarkupPercent: '10.00',
        paymentTermId: 'term-30',
      }),
    );
    await service.ship(order, delivery);
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: 10, unitCost: 143n }),
    );
    // 20 × 110 + 10 × 143 = 3630
    expect(customerBilling.createForB2bDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        orderDeliveryId: 'delivery-1',
        buyerLegalEntityId: 'le-b',
        payment: { paymentTermId: 'term-30', dueDate: '2027-01-18' },
        lines: [expect.objectContaining({ orderItemId: 'order-line-1', stockQty: '30', taxableValue: 3630n })],
      }),
    );
    expect(supplierBilling.createIntercompany).toHaveBeenCalledWith(
      expect.objectContaining({
        customerBillingId: 'cb-1',
        documentNumber: 'IN/26-27/00001',
        legalEntityId: 'le-b',
        lines: [expect.objectContaining({ purchaseOrderItemId: 'po-line-1', primaryQty: '30', unitPrice: 121n })],
      }),
    );
  });
});
