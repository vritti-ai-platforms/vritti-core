import type { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type {
  IssuePrice,
  ItemValuationDomainService,
} from '@domain/inventory-item-sites/services/item-valuation.service';
import type { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { TransportDocumentRulesDomainService } from '@domain/transport-document-rules/services/transport-document-rules.service';
import type { OutboundDelivery } from '@/db/schema';
import { TransportDocumentsService } from './transport-documents.service';

const delivery = (overrides: Partial<OutboundDelivery> = {}) =>
  ({
    id: 'delivery-1',
    deliveryNumber: 'DLV-00001',
    kind: 'TRANSFER',
    receivingSiteId: 'site-b',
    transportDocumentNumber: null,
    transportDocumentDate: null,
    ...overrides,
  }) as OutboundDelivery;

function setup(
  current: OutboundDelivery,
  stock: { quantity: number; unitCost: bigint }[],
  invoicedStockUnitPrice: bigint | null = null,
  rule: { documentName: string; threshold: bigint; currencyCode: string } | null = {
    documentName: 'E-way bill',
    threshold: 5_000_000n,
    currencyCode: 'INR',
  },
  issuePrices = new Map<string, IssuePrice>(),
) {
  const resolve = jest.fn().mockResolvedValue(rule);
  const runAtSite = jest.fn((_site: unknown, work: () => Promise<unknown>) => work());
  const service = new TransportDocumentsService(
    {
      findRowOrThrow: jest.fn().mockResolvedValue(current),
      findTransferTermsOrThrow: jest.fn().mockResolvedValue({
        sellerRegistrationId: 'reg-ts',
        sellerAddress: { countryCode: 'IN', line1: 'Medchal' },
        buyerLegalEntityId: 'le-b',
        invoiceExpected: invoicedStockUnitPrice !== null,
        currencyCode: 'INR',
      }),
      findItemRows: jest
        .fn()
        .mockResolvedValue([{ id: 'item-1', purchaseOrderItemId: 'po-line-1', purchaseOrderId: 'po-1' }]),
      setTransportDocument: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as OutboundDeliveriesDomainService,
    {
      findStockValue: jest
        .fn()
        .mockResolvedValue(stock.map((row) => ({ ...row, deliveryItemId: 'item-1', inventoryItemId: 'item-a' }))),
    } as unknown as DeliveryAllocationsDomainRepository,
    { findRegistrationJurisdictionId: jest.fn().mockResolvedValue('jur-ts') } as unknown as PartiesDomainService,
    { resolve } as unknown as TransportDocumentRulesDomainService,
    {
      findRowsByPurchaseOrderIds: jest
        .fn()
        .mockResolvedValue([{ id: 'po-line-1', primaryUomUnitPrice: invoicedStockUnitPrice }]),
    } as unknown as PurchaseOrderItemsDomainService,
    { runAtSite } as unknown as SiteWorkspacesDomainService,
    { findIssuePrices: jest.fn().mockResolvedValue(issuePrices) } as unknown as ItemValuationDomainService,
  );
  return { service, resolve, runAtSite };
}

describe('TransportDocumentsService', () => {
  it("asks for the supplying site's region rule and values an invoiced delivery at its PO line's price", async () => {
    const { service, resolve, runAtSite } = setup(delivery(), [{ quantity: 100, unitCost: 50_000n }], 55_000n);
    const document = await service.findForDelivery('delivery-1');
    expect(resolve).toHaveBeenCalledWith('IN', 'jur-ts');
    expect(runAtSite).toHaveBeenCalledWith({ siteId: 'site-b', legalEntityId: 'le-b' }, expect.any(Function));
    expect(document).toMatchObject({ documentName: 'E-way bill', required: true, value: { value: '55000.00' } });
  });

  it("values a delivery no invoice follows at the supplying site's valuation price", async () => {
    const { service } = setup(
      delivery(),
      [{ quantity: 100, unitCost: 50_000n }],
      null,
      undefined,
      new Map([['item-a', { per: 'item', price: 52_000n }]]),
    );
    await expect(service.findForDelivery('delivery-1')).resolves.toMatchObject({ value: { value: '52000.00' } });
  });

  it("values a delivery no invoice follows at the stock's own cost for an item never valued", async () => {
    const { service, runAtSite } = setup(delivery(), [{ quantity: 100, unitCost: 50_000n }]);
    const document = await service.findForDelivery('delivery-1');
    expect(runAtSite).not.toHaveBeenCalled();
    expect(document).toMatchObject({ value: { value: '50000.00' } });
  });

  it('needs no document below the threshold', async () => {
    const { service } = setup(delivery(), [{ quantity: 10, unitCost: 50_000n }]);
    await expect(service.assertCarried(delivery())).resolves.toBeNull();
  });

  it('refuses letting a delivery worth the threshold leave without its document', async () => {
    const { service } = setup(delivery(), [{ quantity: 100, unitCost: 50_000n }]);
    await expect(service.assertCarried(delivery())).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'E-way bill Needed' }),
    });
  });

  it('hands the recorded document to the delivery', async () => {
    const recorded = delivery({ transportDocumentNumber: 'EWB-1', transportDocumentDate: '2026-12-19' });
    const { service } = setup(recorded, [{ quantity: 100, unitCost: 50_000n }]);
    await expect(service.assertCarried(recorded)).resolves.toEqual({
      name: 'E-way bill',
      number: 'EWB-1',
      date: '2026-12-19',
    });
  });

  it('has nothing to say for a sale or where no rule applies', async () => {
    await expect(setup(delivery({ kind: 'SALE' }), []).service.findForDelivery('delivery-1')).resolves.toBeNull();
    await expect(setup(delivery(), [], null, null).service.findForDelivery('delivery-1')).resolves.toBeNull();
  });
});
