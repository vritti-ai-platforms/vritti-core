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
  const createDraftForPurchase = jest.fn().mockResolvedValue({ quotationId: 'q-1' });
  const findSiteUnits = jest.fn().mockResolvedValue(options.siteUnits ?? new Map([['item-1', 'uom-strip']]));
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
    { createDraftForPurchase } as unknown as SupplierQuotationsDomainService,
    {} as UomConversionsDomainService,
    { findUnsourcedItemIds } as unknown as PurchasingRulesService,
  );
  return { service, createDraftForPurchase, findSiteUnits };
}

const dto = { id: 'pur-1', supplierId: 'sup-1' };

const sites = [
  { siteId: 'site-1', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata', registrationId: null },
  { siteId: 'site-2', legalEntityId: 'le-a', currencyCode: 'INR', timezone: 'Asia/Kolkata', registrationId: null },
];

function item(id: string, inventoryItemId: string, siteId: string, fields: Record<string, unknown>) {
  return { id, inventoryItemId, siteId, ...fields };
}

describe('PurchasesQuotationsService.request', () => {
  it("drafts a quotation the purchasing org owns with every item still to allocate at each site, in the supplier's unit there else the primary", async () => {
    const { service, createDraftForPurchase, findSiteUnits } = setup();
    await service.request(dto, sites);
    expect(findSiteUnits).toHaveBeenCalledWith('sup-1', 'site-1', ['item-1', 'item-2']);
    expect(findSiteUnits).toHaveBeenCalledWith('sup-1', 'site-2', ['item-1']);
    expect(createDraftForPurchase).toHaveBeenCalledWith(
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
    const { service, createDraftForPurchase } = setup({ secondSiteBlocked: true });
    await service.request(dto, sites);
    expect(createDraftForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          { purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'uom-strip' },
          { purchaseItemId: 'pi-2', inventoryItemId: 'item-2', uomId: 'uom-ml' },
        ],
      }),
    );
  });

  it("leaves out items the site's rules buy only from suppliers set up for them", async () => {
    const { service, createDraftForPurchase } = setup({ unsourced: new Set(['item-2']) });
    const result = await service.request(dto, sites);
    expect(createDraftForPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          { purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'uom-strip' },
          { purchaseItemId: 'pi-4', inventoryItemId: 'item-1', uomId: 'uom-strip' },
        ],
      }),
    );
    expect(result.message).toContain(
      '1 item the supplier is not orderable for or does not have set up at its site left out',
    );
  });

  it('refuses a supplier blocked from purchasing', async () => {
    const { service, createDraftForPurchase } = setup({ purchasingBlocked: true });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Supplier Blocked',
        errors: [{ field: 'supplierId', message: 'Blocked from purchasing' }],
      }),
    });
    expect(createDraftForPurchase).not.toHaveBeenCalled();
  });

  it('refuses a supplier the rules leave none of the items to', async () => {
    const { service, createDraftForPurchase } = setup({ unsourced: new Set(['item-1', 'item-2']) });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Nothing To Quote' }),
    });
    expect(createDraftForPurchase).not.toHaveBeenCalled();
  });

  it('refuses a purchase that does not require quotations', async () => {
    const { service, createDraftForPurchase } = setup({ quotationsRequired: false });
    await expect(service.request(dto, sites)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Quotations Not Required' }),
    });
    expect(createDraftForPurchase).not.toHaveBeenCalled();
  });
});
