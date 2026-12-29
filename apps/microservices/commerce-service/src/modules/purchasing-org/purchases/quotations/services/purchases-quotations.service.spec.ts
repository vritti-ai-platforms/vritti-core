import 'reflect-metadata';
import type { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { type PurchaseRow, PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import type { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import type { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Logger } from '@nestjs/common';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchasesQuotationsService } from './purchases-quotations.service';

beforeAll(() => Logger.overrideLogger(false));

function setup(
  options: {
    purchasingBlocked?: boolean;
    siteUnits?: Map<string, string>;
    unsourced?: Set<string>;
    quotationsRequired?: boolean;
    secondSiteBlocked?: boolean;
    quoted?: string[];
  } = {},
) {
  const purchasesRepository = {
    findDetailOrThrow: jest.fn().mockResolvedValue({
      id: 'pur-1',
      purchaseNumber: 'PUR-202611-0001',
      purchasingOrganizationId: 'po-org-1',
      status: 'OPEN',
      approvalStatus: 'APPROVED',
      quotationsRequired: options.quotationsRequired ?? true,
    } as PurchaseRow),
    assertOpen: PurchasesDomainRepository.prototype.assertOpen,
    assertApproved: PurchasesDomainRepository.prototype.assertApproved,
    notApprovedDetail: PurchasesDomainRepository.prototype.notApprovedDetail,
    requireSiteOf: PurchasesDomainRepository.prototype.requireSiteOf,
  } as unknown as PurchasesDomainRepository;
  const requestForPurchase = jest
    .fn()
    .mockResolvedValue({ quotationId: 'q-1', quotationNumber: 'Q-1', isNew: !options.quoted });
  const findSiteUnits = jest.fn().mockResolvedValue(
    options.siteUnits ??
      new Map([
        ['item-1', 'uom-strip'],
        ['item-2', 'uom-ml'],
      ]),
  );
  const findUnsourcedItemIds = jest.fn().mockResolvedValue(options.unsourced ?? new Set());
  const service = new PurchasesQuotationsService(
    purchasesRepository,
    {
      findByPurchaseId: jest
        .fn()
        .mockResolvedValue([
          item('pi-1', 'item-1', 'site-1', { primaryUomId: 'uom-tab', primaryQty: 100, allocatedPrimaryQty: '0' }),
          item('pi-2', 'item-2', 'site-1', { primaryUomId: 'uom-ml', primaryQty: 50, allocatedPrimaryQty: '10' }),
          item('pi-3', 'item-3', 'site-1', { primaryUomId: 'uom-tab', primaryQty: 20, allocatedPrimaryQty: '20' }),
          item('pi-4', 'item-1', 'site-2', { primaryUomId: 'uom-tab', primaryQty: 30, allocatedPrimaryQty: '0' }),
        ]),
    } as unknown as PurchaseItemsDomainService,
    {
      findByIdOrThrow: jest.fn().mockResolvedValue({ id: 'sup-1' }),
    } as unknown as SuppliersDomainService,
    {
      findPurchasingSnapshot: jest.fn().mockImplementation((_supplierId: string, siteId: string) =>
        Promise.resolve({
          enrollmentId: null,
          isActive: true,
          isSupplierActive: true,
          purchasingBlocked: (options.purchasingBlocked ?? false) || (siteId === 'site-2' && options.secondSiteBlocked),
          legalEntityId: null,
          hasLegalEntityRecord: true,
          currencyCode: 'INR',
          currencyCodes: ['INR'],
          purchaseWay: {
            confirmation: 'NONE',
            invoicing: 'SUPPLIER_INVOICE',
            ordering: 'ORDER_REQUIRED',
            fromOwnSite: false,
          },
        }),
      ),
      requireActiveSnapshot: SupplierTermsDomainService.prototype.requireActiveSnapshot,
      purchasableProblemOf: SupplierTermsDomainService.prototype.purchasableProblemOf,
    } as unknown as SupplierTermsDomainService,
    { findSiteUnits } as unknown as SupplierItemsDomainService,
    {
      requestForPurchase,
      findQuotedPurchaseItems: jest.fn().mockResolvedValue(
        (options.quoted ?? []).map((purchaseItemId) => ({
          supplierId: 'sup-1',
          quotationNumber: 'Q-1',
          purchaseItemId,
        })),
      ),
      findForPurchaseItems: jest
        .fn()
        .mockResolvedValue([quotation('q-1', 'sup-1', 200), quotation('q-2', 'sup-2', 150)]),
    } as unknown as SupplierQuotationsDomainService,
    { resolveFactors: jest.fn().mockResolvedValue({ get: () => undefined }) } as unknown as UomConversionsDomainService,
    { findUnsourcedItemIds } as unknown as PurchasingRulesService,
  );
  return { service, requestForPurchase, findSiteUnits, findUnsourcedItemIds };
}

const dto = { id: 'pur-1', supplierId: 'sup-1' };

const sites = [
  { siteId: 'site-1', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata', registrationId: null },
  { siteId: 'site-2', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata', registrationId: null },
];

function item(id: string, inventoryItemId: string, siteId: string, fields: Record<string, unknown>) {
  return { id, inventoryItemId, inventoryItemName: `Name of ${inventoryItemId}`, siteId, ...fields };
}

function quotation(id: string, supplierId: string, price: number) {
  const unitPrice = { currency: 'INR', value: `${price}.00` };
  const line = { id: `${id}-line`, purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'uom-tab', unitPrice };
  return { id, supplierId, supplierName: supplierId, isPosted: true, items: [line] };
}

describe('PurchasesQuotationsService.findQuotes', () => {
  it("keeps a quote the site's sourcing rules don't allow, marked, beside the others", async () => {
    const { service, findUnsourcedItemIds } = setup();
    findUnsourcedItemIds.mockImplementation((supplierId: string) =>
      Promise.resolve(new Set(supplierId === 'sup-2' ? ['item-1'] : [])),
    );
    const asked = item('pi-1', 'item-1', 'site-1', { defaultOrderDate: null, neededBy: '2027-01-06' });
    const quotes = await service.findQuotes({ id: 'pur-1' } as PurchaseRow, [asked] as never);
    expect(quotes.get('pi-1')).toMatchObject([
      { supplierId: 'sup-2', isAllowed: false },
      { supplierId: 'sup-1', isAllowed: true },
    ]);
    expect(findUnsourcedItemIds).toHaveBeenCalledWith('sup-2', 'site-1', [
      { inventoryItemId: 'item-1', onDate: '2027-01-06' },
    ]);
  });
});

describe('PurchasesQuotationsService.request', () => {
  it("drafts a quotation the purchasing org owns with every item still to allocate at each site, in the supplier's unit there", async () => {
    const { service, requestForPurchase, findSiteUnits } = setup();
    await service.request(dto, sites);
    expect(findSiteUnits).toHaveBeenCalledWith('sup-1', 'site-1', ['item-1', 'item-2']);
    expect(findSiteUnits).toHaveBeenCalledWith('sup-1', 'site-2', ['item-1']);
    expect(requestForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        purchaseId: 'pur-1',
        currencyCode: 'INR',
        lines: [
          { purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'uom-strip' },
          { purchaseItemId: 'pi-2', inventoryItemId: 'item-2', uomId: 'uom-ml' },
          { purchaseItemId: 'pi-4', inventoryItemId: 'item-1', uomId: 'uom-strip' },
        ],
      }),
    );
  });

  it('leaves out the items of a site the supplier is not orderable at', async () => {
    const { service, requestForPurchase } = setup({ secondSiteBlocked: true });
    await service.request(dto, sites);
    expect(requestForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          { purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'uom-strip' },
          { purchaseItemId: 'pi-2', inventoryItemId: 'item-2', uomId: 'uom-ml' },
        ],
      }),
    );
  });

  it("asks also for items the site's sourcing rules don't allow the supplier for", async () => {
    const { service, requestForPurchase } = setup({ unsourced: new Set(['item-1', 'item-2']) });
    await service.request(dto, sites);
    expect(requestForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: ['pi-1', 'pi-2', 'pi-4'].map((purchaseItemId) => expect.objectContaining({ purchaseItemId })),
      }),
    );
  });

  it('asks a supplier only for the items it has no quotation for yet', async () => {
    const { service, requestForPurchase } = setup({ quoted: ['pi-1', 'pi-4'] });
    const result = await service.request(dto, sites);
    expect(requestForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ lines: [{ purchaseItemId: 'pi-2', inventoryItemId: 'item-2', uomId: 'uom-ml' }] }),
    );
    expect(result.message).toContain('1 item added to quotation "Q-1".');
    expect(result.message).toContain('already on Q-1');
  });

  it('asks only for the items the supplier sells, naming the ones left out', async () => {
    const { service, requestForPurchase } = setup({ siteUnits: new Map([['item-1', 'uom-strip']]) });
    const result = await service.request(dto, sites);
    expect(requestForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: ['pi-1', 'pi-4'].map((purchaseItemId) => expect.objectContaining({ purchaseItemId })),
      }),
    );
    expect(result.message).toContain("Left out Name of item-2: the supplier doesn't sell it.");
  });

  it('refuses a supplier that sells nothing left to quote', async () => {
    const { service, requestForPurchase } = setup({
      siteUnits: new Map([['item-1', 'uom-strip']]),
      quoted: ['pi-1', 'pi-4'],
    });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Nothing To Quote',
        detail: expect.stringContaining("doesn't sell Name of item-2, and already has Q-1 for the rest"),
      }),
    });
    expect(requestForPurchase).not.toHaveBeenCalled();
  });

  it('refuses a second quotation of a supplier for the same items, naming the one it has', async () => {
    const { service, requestForPurchase } = setup({ quoted: ['pi-1', 'pi-2', 'pi-4'] });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        label: 'Already Requested',
        errors: [{ field: 'supplierId', message: 'Already has Q-1' }],
      }),
    });
    expect(requestForPurchase).not.toHaveBeenCalled();
  });

  it('refuses a supplier blocked from purchasing', async () => {
    const { service, requestForPurchase } = setup({ purchasingBlocked: true });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Supplier Blocked',
        errors: [{ field: 'supplierId', message: 'Blocked from purchasing' }],
      }),
    });
    expect(requestForPurchase).not.toHaveBeenCalled();
  });

  it('refuses a purchase that does not require quotations', async () => {
    const { service, requestForPurchase } = setup({ quotationsRequired: false });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Quotations Not Required' }),
    });
    expect(requestForPurchase).not.toHaveBeenCalled();
  });
});
