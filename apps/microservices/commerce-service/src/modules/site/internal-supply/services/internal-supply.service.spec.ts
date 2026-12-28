import 'reflect-metadata';
import type { CatalogPricingDomainService } from '@domain/catalogs/services/catalog-pricing.service';
import type { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import type { DeliveryAllocationsDomainService } from '@domain/delivery-allocations/services/delivery-allocations.service';
import type { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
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
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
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
  internalSupply: null,
  ...overrides,
});

const AREA = { salesOrganizationId: 'sanjeevani-sales', distributionChannelId: 'channel-intercompany' };

const warehouse = (overrides: Partial<SiteTaxContextDto> = {}) =>
  site({
    siteId: 'site-medchal',
    name: 'Medchal Warehouse',
    registrationId: 'reg-ts',
    internalSupply: AREA,
    ...overrides,
  });

const po = {
  id: 'po-1',
  poNumber: 'PO-0001',
  siteId: 'site-benz',
  supplyingSiteId: 'site-medchal',
  supplierId: 'sup-wh',
  paymentTermId: 'term-30',
  currencyCode: 'INR',
  orderDate: '2026-12-26',
} as PurchaseOrderRow;

const PURCHASING = { purchasingOrgId: 'porg-1' };
const COMPANY = { purchasingOrgId: '' };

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

// The Intercompany catalog sells Dolo 650 as a strip of 10 tablets; the scheme prices a strip at 12.10
const STRIP = {
  offeringVariantId: 'variant-dolo-strip',
  offeringId: 'offering-dolo',
  code: 'dolo-650-strip',
  offeringName: 'Dolo 650',
  stockUnitsPerSalesUnit: '10',
};

function setup(options: { listed?: boolean; priced?: boolean; catalog?: boolean } = {}) {
  const deliveriesService = {
    assertTransferable: jest.fn().mockResolvedValue(new Map([['item-1', { name: 'Dolo 650', sku: 'dolo-650' }]])),
    create: jest.fn().mockResolvedValue({ id: 'delivery-1', deliveryNumber: 'DLV-00001' }),
  };
  const ordersService = { createForPurchaseOrder: jest.fn(), recordB2bTerms: jest.fn() };
  const allocationsService = { allocate: jest.fn() };
  const partiesService = { requireLegalEntityPartyId: jest.fn().mockResolvedValue('party-le-a') };
  const itemsService = {
    setCatalogPrices: jest.fn(),
    findRowsByPurchaseOrderIds: jest.fn().mockResolvedValue(lines),
  };
  const purchaseOrdersService = { syncTotalAmount: jest.fn(), findDetailOrThrow: jest.fn().mockResolvedValue(po) };
  const enrollments = {
    assertSellsTo: jest.fn(),
  };
  const workspaces = {
    runAtSite: jest.fn((_site: unknown, work: () => Promise<unknown>) => work()),
    runAtSalesOrganization: jest.fn((_salesOrganization: unknown, work: () => Promise<unknown>) => work()),
  };
  const catalogs = {
    findForChannel: jest
      .fn()
      .mockResolvedValue(options.catalog === false ? undefined : { id: 'catalog-ic', name: 'Intercompany' }),
  };
  const step = {
    stepNumber: 10,
    kind: 'ELEMENT',
    priceElementId: 'element-cost',
    name: 'Cost',
    basis: null,
    percent: null,
    rate: 1210n,
    value: 2420n,
    recordId: null,
    taxComponentId: null,
    appliedScaleLevel: null,
    isReplaced: false,
    isStatistical: false,
    isExcluded: false,
    isTax: false,
  };
  const pricing = {
    findListedForItems: jest
      .fn()
      .mockResolvedValue(options.listed === false ? new Map() : new Map([['item-1', STRIP]])),
    priceVariants: jest.fn().mockResolvedValue({
      listings: new Map([
        [
          'dolo-650-strip',
          {
            price:
              options.priced === false
                ? { priced: false, reason: 'No Cost found for this item.', steps: [] }
                : { priced: true, netValue: 2420n, taxValue: 0n, grossValue: 2420n, unitPrice: 1210n, steps: [step] },
          },
        ],
      ]),
    }),
  };
  const valuation = { findPrices: jest.fn().mockResolvedValue(new Map([['item-1', 110n]])) };
  // A strip is 10 tablets, the item's stock unit
  const uomConversions = {
    findPieceUnits: jest.fn().mockResolvedValue(new Map()),
    toPrimaryUomQuantity: jest.fn().mockResolvedValue(10),
    findBaseUnitSizes: jest.fn().mockResolvedValue(new Map([['uom-strip', { symbol: 'strip' }]])),
  };
  const service = new InternalSupplyService(
    purchaseOrdersService as unknown as PurchaseOrdersDomainService,
    itemsService as unknown as PurchaseOrderItemsDomainService,
    enrollments as unknown as SupplierLeEnrollmentsDomainService,
    partiesService as unknown as PartiesDomainService,
    ordersService as unknown as OrdersDomainService,
    allocationsService as unknown as DeliveryAllocationsDomainService,
    deliveriesService as unknown as OutboundDeliveriesDomainService,
    workspaces as unknown as SiteWorkspacesDomainService,
    catalogs as unknown as CatalogsDomainService,
    pricing as unknown as CatalogPricingDomainService,
    valuation as unknown as ItemValuationDomainService,
    uomConversions as unknown as UomConversionsDomainService,
  );
  return {
    service,
    itemsService,
    enrollments,
    workspaces,
    deliveriesService,
    ordersService,
    allocationsService,
    catalogs,
    pricing,
    valuation,
  };
}

describe('InternalSupplyService.prepare', () => {
  it('expects no invoice and leaves the lines unpriced within one company and registration', async () => {
    const { service, itemsService, pricing } = setup();
    const readied = await service.prepare(
      po,
      lines,
      {
        receivingSite: site({ registrationId: 'reg-ts' }),
        supplyingSite: warehouse(),
      },
      PURCHASING,
    );
    expect(readied).toEqual({ invoiceExpected: false });
    expect(itemsService.setCatalogPrices).not.toHaveBeenCalled();
    expect(pricing.priceVariants).not.toHaveBeenCalled();
  });

  it("prices each line as the product the supplying site's sales area sells the item as", async () => {
    const { service, itemsService, enrollments, workspaces, catalogs, pricing, valuation } = setup();
    const readied = await service.prepare(
      po,
      lines,
      {
        receivingSite: site({ legalEntityId: 'le-b' }),
        supplyingSite: warehouse(),
      },
      PURCHASING,
    );
    expect(readied).toEqual({ invoiceExpected: true });
    expect(enrollments.assertSellsTo).toHaveBeenCalledWith('sup-wh', 'le-b');
    // The purchasing organization reads the catalog and the cost in its own workspace
    expect(workspaces.runAtSalesOrganization).not.toHaveBeenCalled();
    expect(workspaces.runAtSite).not.toHaveBeenCalled();
    expect(catalogs.findForChannel).toHaveBeenCalledWith('sanjeevani-sales', 'channel-intercompany');
    // 20 tablets are 2 strips of 10, priced for the buying company on the PO's order date, before tax
    expect(pricing.priceVariants).toHaveBeenCalledWith(
      expect.objectContaining({
        catalogId: 'catalog-ic',
        partyId: 'party-le-a',
        siteId: 'site-medchal',
        onDate: '2026-12-26',
        lines: [{ code: 'dolo-650-strip', quantity: 2 }],
      }),
    );
    // 24.20 for 20 tablets is 1.21 a tablet
    expect(itemsService.setCatalogPrices).toHaveBeenCalledWith(
      lines,
      new Map([
        [
          'po-line-1',
          {
            stockUnitPrice: 121n,
            priceSteps: [expect.objectContaining({ stepNumber: 10, name: 'Cost', value: '2420' })],
          },
        ],
      ]),
    );
    // The cost the scheme reads is what the supplying site values the item at, and only there
    const { costs } = pricing.priceVariants.mock.calls[0][0];
    const costOf = await costs([{ inventoryItemId: 'item-1', siteId: 'site-medchal' }]);
    expect(valuation.findPrices).toHaveBeenCalledWith('site-medchal', ['item-1']);
    expect(costOf({ inventoryItemId: 'item-1', siteId: 'site-medchal' })).toBe(110n);
    expect(costOf({ inventoryItemId: 'item-1', siteId: 'site-benz' })).toBeUndefined();
  });

  it('keeps the prices a purchasing organization gave the lines when a company sends the PO', async () => {
    const { service, itemsService, catalogs } = setup();
    const sites = { receivingSite: site({ legalEntityId: 'le-b' }), supplyingSite: warehouse() };
    const priced = [{ ...lines[0], priceSource: 'CATALOG' }] as PurchaseOrderItemRow[];
    await expect(service.prepare(po, priced, sites, COMPANY)).resolves.toEqual({ invoiceExpected: true });
    expect(catalogs.findForChannel).not.toHaveBeenCalled();
    expect(itemsService.setCatalogPrices).not.toHaveBeenCalled();
    await expect(service.prepare(po, lines, sites, COMPANY)).rejects.toMatchObject({
      response: { label: 'Not Priced Yet' },
    });
  });

  it('shows no catalog price outside a purchasing organization', async () => {
    const { service, catalogs } = setup();
    const query = {
      inventoryItemId: 'item-1',
      uomId: 'uom-strip',
      receivingSite: site({ legalEntityId: 'le-b' }),
      supplyingSites: [warehouse()],
    };
    await expect(service.findCatalogPrices(query, COMPANY)).resolves.toEqual([
      { supplyingSiteId: 'site-medchal', price: null, note: 'Priced by the purchasing organization' },
    ]);
    expect(catalogs.findForChannel).not.toHaveBeenCalled();
  });

  it('prices a draft again from its own lines, so a line shows its price before the PO is sent', async () => {
    const { service, itemsService } = setup();
    await service.priceDraft(po, { receivingSite: site({ legalEntityId: 'le-b' }), supplyingSite: warehouse() });
    expect(itemsService.findRowsByPurchaseOrderIds).toHaveBeenCalledWith(['po-1']);
    expect(itemsService.setCatalogPrices).toHaveBeenCalledWith(lines, expect.any(Map));
  });

  it('refuses a quantity that cannot be counted in what the catalog sells the item by', async () => {
    const { service, itemsService } = setup();
    const odd = [{ ...lines[0], primaryUomQty: 20.0005 }] as PurchaseOrderItemRow[];
    await expect(
      service.prepare(
        po,
        odd,
        { receivingSite: site({ legalEntityId: 'le-b' }), supplyingSite: warehouse() },
        PURCHASING,
      ),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Not a Whole Sales Quantity' }) });
    expect(itemsService.setCatalogPrices).not.toHaveBeenCalled();
  });

  it('quotes one unit of an item from a supplying site for the supplier picker, or says why it has no price', async () => {
    const { service, pricing } = setup();
    const query = { inventoryItemId: 'item-1', uomId: 'uom-strip', onDate: '2026-12-26' };
    // Another company: one strip is quoted, and the scheme here answers 24.20 for it
    await expect(
      service.findCatalogPrices(
        {
          ...query,
          receivingSite: site({ legalEntityId: 'le-b' }),
          supplyingSites: [warehouse()],
        },
        PURCHASING,
      ),
    ).resolves.toEqual([
      {
        supplyingSiteId: 'site-medchal',
        price: expect.objectContaining({
          unitPrice: expect.objectContaining({ currency: 'INR', value: '24.20' }),
          uomSymbol: 'strip',
        }),
        note: null,
      },
    ]);
    expect(pricing.priceVariants).toHaveBeenCalledWith(
      expect.objectContaining({ lines: [{ code: 'dolo-650-strip', quantity: 1 }] }),
    );
    // The same company and registration: stock moves with no invoice
    await expect(
      service.findCatalogPrices(
        {
          ...query,
          receivingSite: site(),
          supplyingSites: [warehouse({ registrationId: site().registrationId })],
        },
        PURCHASING,
      ),
    ).resolves.toEqual([
      { supplyingSiteId: 'site-medchal', price: null, note: 'Stock transfer with no invoice, so no price' },
    ]);
  });

  it('prices across registrations of one company the same way, without asking for an enrollment', async () => {
    const { service, itemsService, enrollments } = setup();
    await service.prepare(po, lines, { receivingSite: site(), supplyingSite: warehouse() }, PURCHASING);
    expect(enrollments.assertSellsTo).not.toHaveBeenCalled();
    expect(itemsService.setCatalogPrices).toHaveBeenCalledWith(
      lines,
      new Map([
        [
          'po-line-1',
          {
            stockUnitPrice: 121n,
            priceSteps: [expect.objectContaining({ stepNumber: 10, name: 'Cost', value: '2420' })],
          },
        ],
      ]),
    );
  });

  it('refuses another company in another country, or a site without a registration', async () => {
    const { service } = setup();
    await expect(
      service.prepare(
        po,
        lines,
        {
          receivingSite: site({ legalEntityId: 'le-b', countryCode: 'OM' }),
          supplyingSite: warehouse(),
        },
        PURCHASING,
      ),
    ).rejects.toMatchObject({ response: { label: 'Another Country' } });
    await expect(
      service.prepare(
        po,
        lines,
        {
          receivingSite: site({ legalEntityId: 'le-b', registrationId: null }),
          supplyingSite: warehouse(),
        },
        PURCHASING,
      ),
    ).rejects.toMatchObject({ response: { label: 'Tax Registration Needed' } });
  });

  it('refuses a supplying site with no internal supply sales area, and sites that are not the PO’s', async () => {
    const { service } = setup();
    await expect(
      service.prepare(
        po,
        lines,
        { receivingSite: site(), supplyingSite: warehouse({ internalSupply: null }) },
        PURCHASING,
      ),
    ).rejects.toMatchObject({ response: { label: 'Internal Supply Sales Area Needed' } });
    await expect(
      service.prepare(
        po,
        lines,
        { receivingSite: site({ siteId: 'site-other' }), supplyingSite: warehouse() },
        PURCHASING,
      ),
    ).rejects.toMatchObject({ response: { label: 'Wrong Sites' } });
  });

  it('refuses an item the catalog has no product on sale for, and a line the pricing scheme gives no price', async () => {
    await expect(
      setup({ listed: false }).service.prepare(
        po,
        lines,
        { receivingSite: site(), supplyingSite: warehouse() },
        PURCHASING,
      ),
    ).rejects.toMatchObject({ response: { label: 'Not On Sale' } });
    await expect(
      setup({ priced: false }).service.prepare(
        po,
        lines,
        { receivingSite: site(), supplyingSite: warehouse() },
        PURCHASING,
      ),
    ).rejects.toMatchObject({
      response: { label: 'No Price', detail: expect.stringContaining('Dolo 650 (No Cost found for this item.)') },
    });
  });
});

describe('InternalSupplyService.placeDelivery', () => {
  it('opens a transfer delivery from the PO lines at the supplying site with no order within one company', async () => {
    const { service, deliveriesService, ordersService, allocationsService } = setup();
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
            packUomId: null,
          },
        ],
        transferTerms: expect.objectContaining({ buyerLegalEntityId: 'le-a', paymentTermId: null }),
      }),
    );
    expect(allocationsService.allocate).toHaveBeenCalledWith('delivery-1');
  });

  it('also places the order holding what is sold when the PO comes from another company', async () => {
    const { service, deliveriesService, ordersService } = setup();
    ordersService.createForPurchaseOrder.mockResolvedValue({ id: 'order-1' });
    await service.placeDelivery(po, { receivingSite: site({ legalEntityId: 'le-b' }), supplyingSite: warehouse() });
    expect(ordersService.createForPurchaseOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        salesOrganizationId: 'sanjeevani-sales',
        distributionChannelId: 'channel-intercompany',
        lines: [
          expect.objectContaining({
            purchaseOrderItemId: 'po-line-1',
            // 20 tablets are 2 strips of 10
            quantity: 2,
            stockUnitsPerSalesUnit: 10,
            offeringVariantId: 'variant-dolo-strip',
            name: 'Dolo 650',
            code: 'dolo-650-strip',
            priceSteps: [expect.objectContaining({ stepNumber: 10, name: 'Cost', value: '2420' })],
          }),
        ],
      }),
      'site-medchal',
    );
    expect(deliveriesService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'INTERCOMPANY',
        transferTerms: expect.objectContaining({ paymentTermId: 'term-30' }),
      }),
    );
  });
});

describe('InternalSupplyService, what one of our sites may supply', () => {
  const buyer = site({ siteId: 'site-kondapur', legalEntityId: 'le-b' });
  const neighbour = site({ siteId: 'site-ameerpet', registrationId: 'reg-ts' });
  const request = (receivingSiteId: string, inventoryItemId = 'item-1') => ({
    receivingSiteId,
    supplyingSiteId: 'site-medchal',
    inventoryItemId,
  });
  const order = (receivingSiteId: string, stockQuantity = 20) => ({
    ...request(receivingSiteId),
    stockQuantity: new Decimal(stockQuantity),
    currencyCode: 'INR',
    onDate: '2026-12-23',
  });

  it('refuses only the items the catalog does not sell, reading it once', async () => {
    const { service, pricing } = setup();
    await expect(
      service.findSaleRefusals([request(buyer.siteId), request(buyer.siteId, 'item-2')], [buyer, warehouse()]),
    ).resolves.toEqual([null, 'Not on sale in "Intercompany"']);
    expect(pricing.findListedForItems).toHaveBeenCalledTimes(1);
  });

  it('names a supplying site with no catalog or no internal supply sales area', async () => {
    await expect(
      setup({ catalog: false }).service.findSaleRefusals([request(buyer.siteId)], [buyer, warehouse()]),
    ).resolves.toEqual(['Medchal Warehouse has no catalog to sell from']);
    await expect(
      setup().service.findSaleRefusals([request(buyer.siteId)], [buyer, warehouse({ internalSupply: null })]),
    ).resolves.toEqual(['Medchal Warehouse has no internal supply sales area']);
  });

  it('asks no catalog for stock that moves with no invoice', async () => {
    const { service, catalogs } = setup({ catalog: false });
    const contexts = [neighbour, warehouse()];
    await expect(service.findSaleRefusals([request(neighbour.siteId)], contexts)).resolves.toEqual([null]);
    await expect(service.findPriceRefusals([order(neighbour.siteId)], contexts)).resolves.toEqual([null]);
    expect(catalogs.findForChannel).not.toHaveBeenCalled();
  });

  it('refuses an order the catalog gives no price for, or cannot count', async () => {
    const contexts = [buyer, warehouse()];
    await expect(setup().service.findPriceRefusals([order(buyer.siteId)], contexts)).resolves.toEqual([null]);
    await expect(setup({ priced: false }).service.findPriceRefusals([order(buyer.siteId)], contexts)).resolves.toEqual([
      'No price in "Intercompany": No Cost found for this item.',
    ]);
    await expect(setup().service.findPriceRefusals([order(buyer.siteId, 20.0005)], contexts)).resolves.toEqual([
      '"Intercompany" sells it by 10 at a time',
    ]);
    await expect(setup({ catalog: false }).service.findPriceRefusals([order(buyer.siteId)], contexts)).resolves.toEqual(
      ['Medchal Warehouse has no catalog to sell from'],
    );
  });

  it('prices what is to be ordered by the catalog, or at cost where no invoice follows', async () => {
    const { service, valuation } = setup();
    const strips = { uomQty: 2, released: false };
    const prices = await service.findSupplyPrices(
      [
        { ...order(buyer.siteId), ...strips },
        { ...order(neighbour.siteId), ...strips },
        { ...order(buyer.siteId), ...strips, released: true },
        { ...order(neighbour.siteId), ...strips, inventoryItemId: 'item-unvalued' },
      ],
      [buyer, neighbour, warehouse()],
      PURCHASING,
    );
    // 24.20 for 20 tablets is 12.10 a strip of 10; the warehouse values a tablet at 1.10
    expect(prices).toEqual([
      { kind: 'CATALOG', unitPrice: { currency: 'INR', value: '12.10' } },
      { kind: 'COST', unitPrice: { currency: 'INR', value: '11.00' } },
      { kind: 'NONE', reason: 'Priced on its order' },
      { kind: 'NONE', reason: 'Medchal Warehouse has no cost price yet' },
    ]);
    expect(valuation.findPrices).toHaveBeenCalledWith('site-medchal', ['item-1', 'item-unvalued']);
  });

  it('says why the catalog gives no price, and tells a site nothing', async () => {
    const asked = { ...order(buyer.siteId), uomQty: 2, released: false };
    const contexts = [buyer, warehouse()];
    await expect(setup({ priced: false }).service.findSupplyPrices([asked], contexts, PURCHASING)).resolves.toEqual([
      { kind: 'NONE', reason: 'No price in "Intercompany": No Cost found for this item.' },
    ]);
    const { service, catalogs, valuation } = setup();
    await expect(service.findSupplyPrices([asked], [], COMPANY)).resolves.toEqual([
      { kind: 'NONE', reason: 'Shown to the purchasing organization' },
    ]);
    expect(catalogs.findForChannel).not.toHaveBeenCalled();
    expect(valuation.findPrices).not.toHaveBeenCalled();
  });

  it('refuses a site whose details were not sent', async () => {
    await expect(setup().service.findSaleRefusals([request(buyer.siteId)], [warehouse()])).rejects.toMatchObject({
      response: { label: 'Site Details Missing' },
    });
  });
});

describe('InternalSupplyService.findPurchaseOrderCost', () => {
  const transfer = { receivingSite: site({ registrationId: 'reg-ts' }), supplyingSite: warehouse() };

  it('costs a transfer with no invoice at what the supplying site values it at', async () => {
    const { service } = setup();
    await expect(service.findPurchaseOrderCost('po-1', transfer, true)).resolves.toEqual({
      kind: 'COST',
      lines: [
        {
          purchaseOrderItemId: 'po-line-1',
          cost: { unitCost: { currency: 'INR', value: '11.00' }, totalCost: { currency: 'INR', value: '22.00' } },
        },
      ],
      totalCost: { currency: 'INR', value: '22.00' },
    });
  });

  it('gives no total while an item has no cost', async () => {
    const { service, valuation } = setup();
    valuation.findPrices.mockResolvedValue(new Map());
    await expect(service.findPurchaseOrderCost('po-1', transfer, true)).resolves.toEqual({
      kind: 'COST',
      lines: [{ purchaseOrderItemId: 'po-line-1', cost: null }],
      totalCost: null,
    });
  });

  it("keeps the order's prices where an invoice follows, and the cost from a site", async () => {
    const { service, valuation } = setup();
    const invoiced = { receivingSite: site(), supplyingSite: warehouse() };
    await expect(service.findPurchaseOrderCost('po-1', invoiced, true)).resolves.toEqual({ kind: 'PRICED' });
    await expect(service.findPurchaseOrderCost('po-1', undefined, true)).resolves.toEqual({ kind: 'PRICED' });
    await expect(service.findPurchaseOrderCost('po-1', transfer, false)).resolves.toEqual({ kind: 'NOT_SHOWN' });
    expect(valuation.findPrices).not.toHaveBeenCalled();
  });
});

describe('InternalSupplyService.findPurchaseOrderTotals', () => {
  const contexts = [
    site({ siteId: 'site-near', registrationId: 'reg-ts' }),
    site({ siteId: 'site-far', legalEntityId: 'le-b' }),
    warehouse(),
  ];
  const order = (id: string, siteId: string) => ({ id, siteId, supplyingSiteId: 'site-medchal' });
  const line = (purchaseOrderId: string, inventoryItemId: string) => ({
    ...lines[0],
    purchaseOrderId,
    inventoryItemId,
  });

  it('totals the orders no invoice follows at cost, reading them together, and leaves the others at their prices', async () => {
    const { service, itemsService, valuation } = setup();
    itemsService.findRowsByPurchaseOrderIds.mockResolvedValue([
      line('po-a', 'item-1'),
      line('po-a', 'item-1'),
      line('po-b', 'item-new'),
    ]);
    await expect(
      service.findPurchaseOrderTotals(
        [order('po-a', 'site-near'), order('po-far', 'site-far'), order('po-b', 'site-near')],
        contexts,
        true,
      ),
    ).resolves.toEqual([
      { purchaseOrderId: 'po-a', total: { kind: 'COST', totalCost: { currency: 'INR', value: '44.00' } } },
      { purchaseOrderId: 'po-far', total: { kind: 'PRICED' } },
      { purchaseOrderId: 'po-b', total: { kind: 'COST', totalCost: null } },
    ]);
    expect(itemsService.findRowsByPurchaseOrderIds).toHaveBeenCalledWith(['po-a', 'po-b']);
    expect(valuation.findPrices).toHaveBeenCalledTimes(1);
  });

  it('tells a site only that no invoice follows, reading no cost', async () => {
    const { service, itemsService, valuation } = setup();
    await expect(
      service.findPurchaseOrderTotals([order('po-a', 'site-near'), order('po-far', 'site-far')], contexts, false),
    ).resolves.toEqual([
      { purchaseOrderId: 'po-a', total: { kind: 'NOT_SHOWN' } },
      { purchaseOrderId: 'po-far', total: { kind: 'PRICED' } },
    ]);
    expect(itemsService.findRowsByPurchaseOrderIds).not.toHaveBeenCalled();
    expect(valuation.findPrices).not.toHaveBeenCalled();
  });
});
