import type {
  IssuePrice,
  ItemValuationDomainService,
} from '@domain/inventory-item-sites/services/item-valuation.service';
import 'reflect-metadata';
import type { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import type { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import type { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { LocationsDomainService } from '@domain/locations/services/locations.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import type { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import type { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import type { TaxResolutionDomainService } from '@domain/tax-groups/services/tax-resolution.service';
import { Logger } from '@nestjs/common';
import type { OutboundDelivery, OutboundDeliveryTransferTerms } from '@/db/schema';
import { InternalShipmentsService } from './internal-shipments.service';

beforeAll(() => Logger.overrideLogger(false));

const delivery = {
  id: 'delivery-1',
  deliveryNumber: 'DLV-00001',
  siteId: 'site-medchal',
  legalEntityId: 'le-a',
  partyId: 'party-le',
  receivingSiteId: 'site-benz',
  shipToAddress: { countryCode: 'IN', line1: 'MG Road' },
  goodsIssuedAt: new Date('2026-12-19T06:00:00Z'),
} as OutboundDelivery;

const terms = (overrides: Partial<OutboundDeliveryTransferTerms> = {}): OutboundDeliveryTransferTerms => ({
  outboundDeliveryId: 'delivery-1',
  organizationId: 'org-1',
  buyerLegalEntityId: 'le-a',
  currencyCode: 'INR',
  sellerRegistrationId: 'reg-ts',
  buyerRegistrationId: 'reg-ts',
  sellerAddress: { countryCode: 'IN', line1: 'Medchal' },
  fiscalYearStartMonth: 4,
  invoiceExpected: false,
  paymentTermId: null,
  ...overrides,
});

function setup(deliveryTerms: OutboundDeliveryTransferTerms, issuePrices = new Map<string, IssuePrice>()) {
  const deliveriesService = {
    findTransferTermsOrThrow: jest.fn().mockResolvedValue(deliveryTerms),
    findItemRows: jest
      .fn()
      .mockResolvedValue([
        { id: 'delivery-line-1', purchaseOrderItemId: 'po-line-1', purchaseOrderId: 'po-1', packUomId: null },
      ]),
  };
  const allocationsRepository = {
    findShippedStock: jest.fn().mockResolvedValue([
      {
        deliveryItemId: 'delivery-line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-tab',
        tracking: 'LOT',
        quantId: 'q-1',
        quantity: 20,
        lotId: 'lot-1',
        supplierId: 'sup-1',
        unitCost: 100n,
        packQty: null,
      },
      {
        deliveryItemId: 'delivery-line-1',
        inventoryItemId: 'item-1',
        uomId: 'uom-tab',
        tracking: 'LOT',
        quantId: 'q-2',
        quantity: 10,
        lotId: 'lot-2',
        supplierId: 'sup-1',
        unitCost: 130n,
        packQty: null,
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
    findRowsByPurchaseOrderIds: jest
      .fn()
      .mockResolvedValue([{ id: 'po-line-1', uomQty: 3, primaryUomQty: 30, primaryUomUnitPrice: 121n }]),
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
      lines: [{ outboundDeliveryItemId: 'delivery-line-1', unitPrice: 121n, taxableValue: 3630n, taxAmount: 182n }],
    }),
  };
  const supplierBilling = {
    createIntercompany: jest.fn().mockResolvedValue({ id: 'sb-1' }),
    findInvoicingMoves: jest.fn().mockResolvedValue([]),
  };
  const findIssuePrices = jest.fn().mockResolvedValue(issuePrices);
  const service = new InternalShipmentsService(
    deliveriesService as unknown as OutboundDeliveriesDomainService,
    allocationsRepository as unknown as DeliveryAllocationsDomainRepository,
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
    { resolve: jest.fn() } as unknown as TaxResolutionDomainService,
    { findIssuePrices } as unknown as ItemValuationDomainService,
  );
  return { service, quantsService, inbound, inboundLines, customerBilling, supplierBilling };
}

describe('InternalShipmentsService.ship', () => {
  it("moves stock no invoice follows at the supplying site's valuation price, whatever each batch cost", async () => {
    const { service, quantsService } = setup(terms(), new Map([['item-1', { per: 'item', price: 110n }]]));
    await service.ship(delivery);
    expect(quantsService.createQuantScoped).toHaveBeenCalledTimes(2);
    for (const [quant] of quantsService.createQuantScoped.mock.calls) {
      expect(quant).toMatchObject({ unitCost: 110n });
    }
  });

  it("moves an item valued per batch at each batch's own cost", async () => {
    const { service, quantsService } = setup(terms(), new Map([['item-1', { per: 'batch' }]]));
    await service.ship(delivery);
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith(expect.objectContaining({ unitCost: 100n }));
  });

  it('puts each quant of an item never valued in transit at its cost on an inbound delivery of the PO, billing nothing on one registration', async () => {
    const { service, quantsService, inbound, inboundLines, customerBilling } = setup(terms());
    await service.ship(delivery);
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
        outboundDeliveryId: 'delivery-1',
        supplierDeliveryNoteNumber: 'DLV-00001',
      }),
    );
    // 30 tablets in a PO unit of 10 tablets
    expect(inboundLines.addForPurchase).toHaveBeenCalledWith(expect.anything(), [
      { purchaseOrderItemId: 'po-line-1', quantity: 3, primaryUomQty: 30 },
    ]);
    expect(inboundLines.addLineQuants).toHaveBeenCalledWith([
      { inboundDeliveryLineId: 'inbound-line-1', transitQuantId: 'transit-1', quantity: 20, packQty: null },
      { inboundDeliveryLineId: 'inbound-line-1', transitQuantId: 'transit-2', quantity: 10, packQty: null },
    ]);
    expect(customerBilling.createForB2bDelivery).not.toHaveBeenCalled();
  });

  it("moves what is invoiced at the PO line's price and bills both sides under the term", async () => {
    const { service, quantsService, customerBilling, supplierBilling } = setup(
      terms({
        buyerLegalEntityId: 'le-b',
        buyerRegistrationId: 'reg-ap',
        invoiceExpected: true,
        paymentTermId: 'term-30',
      }),
    );
    await service.ship(delivery);
    expect(quantsService.createQuantScoped).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: 10, unitCost: 121n }),
    );
    // 30 tablets at the 1.21 the PO agreed, whatever each batch cost = 3630
    expect(customerBilling.createForB2bDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        outboundDeliveryId: 'delivery-1',
        buyerLegalEntityId: 'le-b',
        payment: { paymentTermId: 'term-30', dueDate: '2027-01-18' },
        lines: [
          expect.objectContaining({ outboundDeliveryItemId: 'delivery-line-1', stockQty: '30', taxableValue: 3630n }),
        ],
      }),
      expect.any(Function),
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
