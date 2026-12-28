import 'reflect-metadata';
import type { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import type { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { CreateDirectReceiptDto } from '@domain/purchases/dto/request/create-direct-receipt.dto';
import type { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { receivedFirst } from '@/db/schema';
import {
  type DirectOrder,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasesDirectReceiptsService } from './purchases-direct-receipts.service';

beforeAll(() => Logger.overrideLogger(false));

const site = { siteId: 'site-1', leCurrencyCode: 'INR' };

const allocation = (id: string, overrides: Partial<OrderingAllocationRow> = {}): OrderingAllocationRow =>
  ({
    id,
    purchaseId: 'pur-1',
    purchaseNumber: 'PUR-202611-0001',
    purchaseStatus: 'OPEN',
    receivingClosedAt: null,
    purchaseItemId: `pi-${id}`,
    inventoryItemId: `inv-${id}`,
    inventoryItemName: `Item ${id}`,
    supplierId: 'sup-1',
    uomId: 'uom-strip',
    uomQty: 10,
    primaryUomQty: 100,
    scheduledPrimaryQty: 0,
    currencyCode: 'INR',
    unitPrice: 500n,
    contentUomId: null,
    contentUnitPrice: null,
    tracking: 'NONE',
    ...overrides,
  }) as OrderingAllocationRow;

const receipt = (lines: CreateDirectReceiptDto['lines'], overrides: Partial<CreateDirectReceiptDto> = {}) =>
  ({ supplierId: 'sup-1', receivedDate: '2026-11-22T10:00:00Z', lines, ...overrides }) as CreateDirectReceiptDto;

function setup(allocations: OrderingAllocationRow[]) {
  const allocationsService = {
    findForOrdering: jest.fn().mockResolvedValue(allocations),
    openToOrder: PurchaseItemAllocationsDomainService.prototype.openToOrder,
  };
  const orderLines = [{ id: 'line-1', purchaseOrderId: 'po-1', uomQty: 10, primaryUomQty: 100 }];
  const purchaseOrderItemsService = { findRowsByPurchaseOrderIds: jest.fn().mockResolvedValue(orderLines) };
  const deliveryLinesService = { findRemainingToDeliver: jest.fn().mockResolvedValue(new Map([['line-1', 100]])) };
  let orderCount = 0;
  const orderingService = {
    assertRatesGiven: PurchaseOrderingService.prototype.assertRatesGiven,
    dateOf: PurchaseOrderingService.prototype.dateOf,
    createDirectOrder: jest.fn((_order: DirectOrder) => {
      orderCount += 1;
      return Promise.resolve({ po: { id: `po-${orderCount}` }, lineByAllocation: new Map(), lines: [] });
    }),
    receiveOpenLines: jest.fn().mockResolvedValue({ data: { id: 'gr-1', grNumber: 'GR-202611-0001' } }),
  };
  const service = new PurchasesDirectReceiptsService(
    { runInTransaction: jest.fn((fn: () => unknown) => fn()) } as unknown as PrimaryDatabaseService,
    allocationsService as unknown as PurchaseItemAllocationsDomainService,
    {
      resolveExchangeRateOrThrow: PurchaseOrdersDomainService.prototype.resolveExchangeRateOrThrow,
    } as unknown as PurchaseOrdersDomainService,
    purchaseOrderItemsService as unknown as PurchaseOrderItemsDomainService,
    deliveryLinesService as unknown as InboundDeliveryLinesDomainService,
    {
      findPurchasingSnapshot: jest.fn().mockResolvedValue({ purchasingOrganizationId: 'po-1' }),
      requireActiveSnapshot: (terms: unknown) => terms,
    } as unknown as SupplierTermsDomainService,
    { canPurchaseAtSite: jest.fn() } as unknown as InventoryItemSitesDomainRepository,
    {
      toPrimaryUomQuantity: jest.fn((_item: string, _uom: string, qty: number) => Promise.resolve(qty * 10)),
      priceAtUsualContent: jest.fn((_itemId, _uomId, entered) => Promise.resolve({ ...entered, contentPrice: null })),
      findContentPrices: jest.fn((lines) => Promise.resolve(lines.map(() => null))),
    } as unknown as UomConversionsDomainService,
    orderingService as unknown as PurchaseOrderingService,
  );
  return { service, allocationsService, orderingService, orderLines };
}

describe('PurchasesDirectReceiptsService.create', () => {
  it('receives allocations of two purchases on one confirmed PO and drafts a receipt of it', async () => {
    const first = allocation('a1');
    const second = allocation('a2', { purchaseId: 'pur-2', purchaseNumber: 'PUR-202611-0002' });
    const { service, orderingService, orderLines } = setup([first, second]);
    const linePrice = { currency: 'INR', value: '7.25' } as CurrencyAmountDto;

    const result = await service.create(
      receipt([
        { allocationId: 'a1', uomQty: 4 },
        { allocationId: 'a2', primaryQty: 30, unitPrice: linePrice },
      ]),
      site,
    );

    expect(orderingService.createDirectOrder).toHaveBeenCalledTimes(1);
    expect(orderingService.createDirectOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        siteId: 'site-1',
        supplierId: 'sup-1',
        currencyCode: 'INR',
        exchangeRate: { fromUnits: 1, toUnits: 1 },
        orderDate: '2026-11-22',
        lines: [
          expect.objectContaining({ allocation: first, uomQty: 4, primaryUomQty: 40, unitPrice: 500n }),
          expect.objectContaining({ allocation: second, uomQty: 3, primaryUomQty: 30, unitPrice: 725n }),
        ],
      }),
    );
    expect(orderingService.receiveOpenLines).toHaveBeenCalledWith(
      expect.objectContaining({ siteId: 'site-1', supplierId: 'sup-1' }),
      orderLines,
      new Map([['line-1', 100]]),
      expect.objectContaining({ receivedDate: '2026-11-22T10:00:00Z' }),
    );
    expect(result.data).toEqual({ id: 'gr-1', grNumber: 'GR-202611-0001' });
    expect(result.message).toContain('across 2 purchases');
  });

  it('makes one confirmed PO per currency in currency order', async () => {
    const { service, orderingService } = setup([allocation('a1', { currencyCode: 'USD' }), allocation('a2')]);

    await service.create(
      receipt(
        [
          { allocationId: 'a1', uomQty: 1 },
          { allocationId: 'a2', uomQty: 1 },
        ],
        {
          exchangeRates: [{ currencyCode: 'USD', rate: { fromUnits: 1, toUnits: 83 } }],
        },
      ),
      site,
    );

    expect(orderingService.createDirectOrder.mock.calls.map(([order]) => order.currencyCode)).toEqual(['INR', 'USD']);
  });

  it('requires a rate for a currency other than the legal entity currency', async () => {
    const { service, orderingService } = setup([allocation('a1', { currencyCode: 'USD' })]);

    await expect(service.create(receipt([{ allocationId: 'a1', uomQty: 1 }]), site)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Exchange Rate Required' }),
    });
    expect(orderingService.createDirectOrder).not.toHaveBeenCalled();
  });

  it('rejects a line naming an allocation that is not a released direct receipt allocation', async () => {
    const { service } = setup([allocation('a1')]);

    await expect(service.create(receipt([{ allocationId: 'a9', uomQty: 1 }]), site)).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ label: 'Allocation Not Found' }),
    });
  });

  it('requires a price when neither the line nor its allocation has one', async () => {
    const { service } = setup([allocation('a1', { unitPrice: null })]);

    await expect(service.create(receipt([{ allocationId: 'a1', uomQty: 1 }]), site)).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ label: 'Price Required' }),
    });
  });

  it('refuses an allocation of a purchase closed for receiving', async () => {
    const { service } = setup([allocation('a1', { receivingClosedAt: new Date() })]);

    await expect(service.create(receipt([{ allocationId: 'a1', uomQty: 1 }]), site)).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Not Receiving' }),
    });
  });
});

describe('PurchasesDirectReceiptsService.findOpenLines', () => {
  it('lists only allocations with quantity still to receive on open purchases still receiving', async () => {
    const { service, allocationsService } = setup([
      allocation('open', { scheduledPrimaryQty: 40 }),
      allocation('full', { scheduledPrimaryQty: 100 }),
      allocation('closed', { receivingClosedAt: new Date() }),
      allocation('cancelled', { purchaseStatus: 'CANCELLED' }),
    ]);

    const lines = await service.findOpenLines({ supplierId: 'sup-1', purchasingOrganizationId: 'po-1' }, 'site-1');

    expect(allocationsService.findForOrdering).toHaveBeenCalledWith(
      {
        supplierId: 'sup-1',
        siteId: 'site-1',
        purchasingOrganizationId: 'po-1',
        released: true,
      },
      receivedFirst,
    );
    expect(lines).toEqual([expect.objectContaining({ allocationId: 'open', openPrimaryQty: 60, openQty: 6 })]);
  });
});
