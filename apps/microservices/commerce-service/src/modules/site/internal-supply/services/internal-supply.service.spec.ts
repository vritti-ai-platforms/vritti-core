import 'reflect-metadata';
import type { DeliveryAllocationsDomainService } from '@domain/delivery-allocations/services/delivery-allocations.service';
import type { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import type { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { Logger } from '@nestjs/common';
import { InternalSupplyService } from './internal-supply.service';

beforeAll(() => Logger.overrideLogger(false));

const site = (overrides: Partial<SiteTaxContextDto> = {}): SiteTaxContextDto => ({
  siteId: 'site-benz',
  name: 'Benz Circle',
  legalEntityId: 'le-a',
  currencyCode: 'INR',
  countryCode: 'IN',
  fiscalYearStartMonth: 4,
  registrationId: 'reg-ap',
  address: { countryCode: 'IN', line1: 'MG Road' },
  ...overrides,
});

const warehouse = (overrides: Partial<SiteTaxContextDto> = {}) =>
  site({ siteId: 'site-medchal', name: 'Medchal Warehouse', registrationId: 'reg-ts', ...overrides });

const po = {
  id: 'po-1',
  poNumber: 'PO-0001',
  siteId: 'site-benz',
  supplyingSiteId: 'site-medchal',
  supplierId: 'sup-wh',
  currencyCode: 'INR',
} as PurchaseOrderRow;

const lines = [
  {
    id: 'po-line-1',
    inventoryItemId: 'item-1',
    inventoryItemName: 'Dolo 650',
    uomQty: 2,
    primaryUomQty: 20,
    cancelledPrimaryQty: 0,
    primaryUomUnitPrice: 0n,
  },
] as PurchaseOrderItemRow[];

function setup(quants: { inventoryItemId: string; quantity: number; unitCost: bigint }[]) {
  const deliveriesService = {
    assertTransferable: jest.fn().mockResolvedValue(new Map([['item-1', { name: 'Dolo 650', sku: 'dolo-650' }]])),
    create: jest.fn().mockResolvedValue({ id: 'delivery-1', deliveryNumber: 'DLV-00001' }),
  };
  const ordersService = { createForPurchaseOrder: jest.fn(), recordB2bTerms: jest.fn() };
  const allocationsService = { allocate: jest.fn() };
  const partiesService = { requireLegalEntityPartyId: jest.fn().mockResolvedValue('party-le-a') };
  const itemsService = {
    setEstimatedPrices: jest.fn(),
    findRowsByPurchaseOrderIds: jest.fn().mockResolvedValue(lines),
  };
  const purchaseOrdersService = { syncTotalAmount: jest.fn(), findDetailOrThrow: jest.fn().mockResolvedValue(po) };
  const enrollments = {
    requireIntercompanyTerms: jest.fn().mockResolvedValue({ transferMarkupPercent: '10.00', paymentTermId: 'term-30' }),
  };
  const quantsRepository = { findPickQuants: jest.fn().mockResolvedValue(quants) };
  const workspaces = { runAtSite: jest.fn((_site: unknown, work: () => Promise<unknown>) => work()) };
  const service = new InternalSupplyService(
    purchaseOrdersService as unknown as PurchaseOrdersDomainService,
    itemsService as unknown as PurchaseOrderItemsDomainService,
    enrollments as unknown as SupplierLeEnrollmentsDomainService,
    partiesService as unknown as PartiesDomainService,
    ordersService as unknown as OrdersDomainService,
    allocationsService as unknown as DeliveryAllocationsDomainService,
    deliveriesService as unknown as OutboundDeliveriesDomainService,
    quantsRepository as unknown as InventoryItemQuantsDomainRepository,
    workspaces as unknown as SiteWorkspacesDomainService,
  );
  return { service, itemsService, enrollments, workspaces, deliveriesService, ordersService, allocationsService };
}

describe('InternalSupplyService.prepare', () => {
  it('expects no invoice and leaves the lines unpriced within one company and registration', async () => {
    const { service, itemsService } = setup([]);
    const readied = await service.prepare(po, lines, {
      receivingSite: site({ registrationId: 'reg-ts' }),
      supplyingSite: warehouse(),
    });
    expect(readied).toEqual({ invoiceExpected: false });
    expect(itemsService.setEstimatedPrices).not.toHaveBeenCalled();
  });

  it('prices the lines at the average stock cost across registrations of one company', async () => {
    const { service, itemsService, enrollments } = setup([
      { inventoryItemId: 'item-1', quantity: 10, unitCost: 100n },
      { inventoryItemId: 'item-1', quantity: 30, unitCost: 200n },
    ]);
    const readied = await service.prepare(po, lines, { receivingSite: site(), supplyingSite: warehouse() });
    expect(readied).toEqual({ invoiceExpected: true });
    expect(enrollments.requireIntercompanyTerms).not.toHaveBeenCalled();
    // (10 × 100 + 30 × 200) / 40 = 175 a tablet
    expect(itemsService.setEstimatedPrices).toHaveBeenCalledWith(lines, new Map([['po-line-1', 175n]]));
  });

  it('marks the average cost up to another company', async () => {
    const { service, itemsService } = setup([{ inventoryItemId: 'item-1', quantity: 10, unitCost: 175n }]);
    await service.prepare(po, lines, {
      receivingSite: site({ legalEntityId: 'le-b' }),
      supplyingSite: warehouse(),
    });
    // 175 × 1.10 = 192.5 → 193, rounded half up
    expect(itemsService.setEstimatedPrices).toHaveBeenCalledWith(lines, new Map([['po-line-1', 193n]]));
  });

  it('refuses another company in another country, or a site without a registration', async () => {
    const { service } = setup([]);
    await expect(
      service.prepare(po, lines, {
        receivingSite: site({ legalEntityId: 'le-b', countryCode: 'OM' }),
        supplyingSite: warehouse(),
      }),
    ).rejects.toMatchObject({ response: { label: 'Another Country' } });
    await expect(
      service.prepare(po, lines, {
        receivingSite: site({ legalEntityId: 'le-b', registrationId: null }),
        supplyingSite: warehouse(),
      }),
    ).rejects.toMatchObject({ response: { label: 'Tax Registration Needed' } });
  });

  it('refuses pricing an item the supplying site holds none of, and sites that are not the PO’s', async () => {
    const { service } = setup([]);
    await expect(
      service.prepare(po, lines, { receivingSite: site(), supplyingSite: warehouse() }),
    ).rejects.toMatchObject({ response: { label: 'No Stock to Price' } });
    await expect(
      service.prepare(po, lines, { receivingSite: site({ siteId: 'site-other' }), supplyingSite: warehouse() }),
    ).rejects.toMatchObject({ response: { label: 'Wrong Sites' } });
  });
});

describe('InternalSupplyService.placeDelivery', () => {
  it('opens a transfer delivery from the PO lines at the supplying site with no order within one company', async () => {
    const { service, deliveriesService, ordersService, allocationsService } = setup([]);
    await service.placeDelivery(po, { receivingSite: site(), supplyingSite: warehouse() });
    expect(ordersService.createForPurchaseOrder).not.toHaveBeenCalled();
    expect(deliveriesService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'TRANSFER',
        partyId: 'party-le-a',
        receivingSiteId: 'site-benz',
        shipped: true,
        lines: [
          {
            source: 'purchaseOrder',
            purchaseOrderItemId: 'po-line-1',
            inventoryItemId: 'item-1',
            name: 'Dolo 650',
            code: 'dolo-650',
            quantity: 20,
          },
        ],
        transferTerms: expect.objectContaining({ buyerLegalEntityId: 'le-a', transferMarkupPercent: null }),
      }),
    );
    expect(allocationsService.allocate).toHaveBeenCalledWith('delivery-1');
  });

  it('also places the order holding what is sold when the PO comes from another company', async () => {
    const { service, deliveriesService, ordersService } = setup([]);
    ordersService.createForPurchaseOrder.mockResolvedValue({ id: 'order-1' });
    await service.placeDelivery(po, { receivingSite: site({ legalEntityId: 'le-b' }), supplyingSite: warehouse() });
    expect(ordersService.createForPurchaseOrder).toHaveBeenCalled();
    expect(deliveriesService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'INTERCOMPANY',
        transferTerms: expect.objectContaining({ transferMarkupPercent: '10.00', paymentTermId: 'term-30' }),
      }),
    );
  });
});
