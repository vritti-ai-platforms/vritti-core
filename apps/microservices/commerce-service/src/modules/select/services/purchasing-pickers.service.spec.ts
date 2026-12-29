import 'reflect-metadata';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import type { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import type { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type { SupplierPickerPricesService } from '@/modules/site/purchasing-rules/services/supplier-picker-prices.service';
import {
  type PricedSuppliersSelectQueryDto,
  SupplierSelectModeValues,
} from '../dto/request/suppliers-select-query.dto';
import { PurchasingPickersService } from './purchasing-pickers.service';

function setup() {
  const findForSelect = jest.fn().mockResolvedValue({ options: [], hasMore: false });
  const none = {} as never;
  const service = new PurchasingPickersService(
    none,
    none,
    { findForSelect } as unknown as SuppliersDomainService,
    none,
    none,
    none,
    none,
    none,
    none,
    none,
    {} as never,
    {} as never,
  );
  return { service, findForSelect };
}

const query = { mode: SupplierSelectModeValues.ENROLLABLE } as never;

describe('PurchasingPickersService.findSuppliers, enrollable', () => {
  it('leaves out what a purchasing organization has enrolled', async () => {
    const { service, findForSelect } = setup();
    await service.findSuppliers(query, [], { purchasingOrgId: 'porg-1', legalEntityId: '', siteId: '' });
    expect(findForSelect).toHaveBeenCalledWith(query, {
      activeOnly: true,
      notEnrolledIn: { purchasingOrganizationId: 'porg-1' },
    });
  });

  it("leaves out what a legal entity has enrolled, in the legal entity's own workspace", async () => {
    const { service, findForSelect } = setup();
    await service.findSuppliers(query, [], { purchasingOrgId: '', legalEntityId: 'le-1', siteId: '' });
    expect(findForSelect).toHaveBeenCalledWith(query, { activeOnly: true, notEnrolledIn: { legalEntityId: 'le-1' } });
  });

  it('refuses a site workspace, where no supplier is enrolled', () => {
    const { service } = setup();
    expect(() =>
      service.findSuppliers(query, [], { purchasingOrgId: '', legalEntityId: 'le-1', siteId: 'site-1' }),
    ).toThrow(expect.objectContaining({ response: expect.objectContaining({ label: 'Not an Enrolling Workspace' }) }));
  });
});

describe('PurchasingPickersService.findSuppliers, only our own sites', () => {
  it.each([
    [SupplierSelectModeValues.ALL, {}],
    [SupplierSelectModeValues.NEW_ITEM_SUPPLIER, {}],
    [SupplierSelectModeValues.ITEM, { inventoryItemId: 'item-1' }],
    [SupplierSelectModeValues.ENROLLABLE, {}],
  ])('narrows the %s mode', async (mode, inputs) => {
    const { service, findForSelect } = setup();
    const internal = { mode, internalOnly: true, ...inputs } as never;
    await service.findSuppliers(internal, [], { purchasingOrgId: 'porg-1', legalEntityId: '', siteId: '' });
    expect(findForSelect).toHaveBeenCalledWith(internal, expect.objectContaining({ internalOnly: true }));
  });
});

describe('PurchasingPickersService.findSuppliers, for a document', () => {
  const inPurchasingOrg = { purchasingOrgId: 'porg-1', legalEntityId: '', siteId: '' };
  const standing = (purchasingOrganizationId: string, value: string) => ({
    purchasingOrganizationId,
    enrollment: { purchasingOrganizationId, standing: value },
  });

  function setupTerms(quotations = {}, purchaseItems = {}, supplierItems = {}) {
    const findForTermsSelect = jest.fn().mockResolvedValue({ options: [], hasMore: false });
    const none = {} as never;
    const service = new PurchasingPickersService(
      none,
      none,
      { findForTermsSelect } as unknown as SuppliersDomainService,
      none,
      none,
      none,
      supplierItems as never,
      {
        findDetailOrThrow: jest.fn().mockResolvedValue({ id: 'pur-1', purchasingOrganizationId: 'porg-2' }),
      } as never,
      none,
      none,
      quotations as never,
      purchaseItems as never,
    );
    return { service, findForTermsSelect };
  }

  it.each([
    [SupplierSelectModeValues.ORDER, 'ORDERABLE', {}],
    [SupplierSelectModeValues.DELIVERY, 'ORDERABLE', {}],
    [SupplierSelectModeValues.RECEIPT, 'ORDERABLE', { outsideOnly: true }],
    [SupplierSelectModeValues.INVOICE, 'ENROLLED', { outsideOnly: true }],
  ])('lists for the %s mode who is %s in the purchasing organization', async (mode, value, filters) => {
    const { service, findForTermsSelect } = setupTerms();
    const query = { mode, purchasingOrganizationId: 'porg-2' } as never;
    await service.findSuppliers(query, [], inPurchasingOrg);
    expect(findForTermsSelect).toHaveBeenCalledWith(query, { ...standing('porg-2', value), ...filters });
  });

  it("lists for a quotation the outside suppliers active in the request's purchasing organization", async () => {
    const { service, findForTermsSelect } = setupTerms();
    const query = { mode: SupplierSelectModeValues.QUOTATION } as never;
    await service.findSuppliers(query, [], inPurchasingOrg);
    expect(findForTermsSelect).toHaveBeenCalledWith(query, { ...standing('porg-1', 'ACTIVE'), outsideOnly: true });
    expect(() => service.findSuppliers(query, [], { purchasingOrgId: '', legalEntityId: 'le-1', siteId: '' })).toThrow(
      expect.objectContaining({ response: expect.objectContaining({ label: 'Not a Purchasing Organization' }) }),
    );
  });

  it("lists for a purchase's quotation request the suppliers that sell an item they have not quoted", async () => {
    const quotedFor = (supplierId: string, purchaseItemId: string) => ({
      supplierId,
      quotationNumber: 'Q-1',
      purchaseItemId,
    });
    const quoted = [quotedFor('sup-1', 'pi-1'), quotedFor('sup-1', 'pi-2'), quotedFor('sup-2', 'pi-1')];
    const sells = (supplierId: string, inventoryItemId: string) => ({ supplierId, inventoryItemId });
    // sup-1 quoted both it sells, sup-2 one of its two, sup-3 the only one it sells, sup-4 nothing yet
    quoted.push(quotedFor('sup-3', 'pi-1'));
    const findSellersOf = jest
      .fn()
      .mockResolvedValue([
        sells('sup-1', 'item-1'),
        sells('sup-1', 'item-2'),
        sells('sup-2', 'item-1'),
        sells('sup-2', 'item-2'),
        sells('sup-3', 'item-1'),
        sells('sup-4', 'item-1'),
      ]);
    const { service, findForTermsSelect } = setupTerms(
      { findQuotedPurchaseItems: jest.fn().mockResolvedValue(quoted) },
      {
        findUnallocatedItems: jest.fn().mockResolvedValue([
          { id: 'pi-1', inventoryItemId: 'item-1' },
          { id: 'pi-2', inventoryItemId: 'item-2' },
        ]),
      },
      { findSellersOf },
    );
    const query = { mode: SupplierSelectModeValues.QUOTATION_REQUEST, purchaseId: 'pur-1' } as never;
    await service.findSuppliers(query, [], inPurchasingOrg);
    expect(findForTermsSelect).toHaveBeenCalledWith(query, {
      ...standing('porg-2', 'ORDERABLE'),
      outsideOnly: true,
      onlySupplierIds: ['sup-2', 'sup-4'],
    });
  });
});

describe('PurchasingPickersService.findSuppliers, priced', () => {
  const context = (siteId: string) => ({ siteId }) as SiteTaxContextDto;
  const priced = {
    mode: SupplierSelectModeValues.PRICED,
    enrolledAtSiteId: 'site-kondapur',
    purchasingOrganizationId: 'porg-1',
    pricedItemId: 'item-1',
    pricedUomId: 'uom-strip',
    additionalKeys: 'itemPrice,itemPriceNote',
    internalOnly: true,
    siteTaxContexts: [context('site-kondapur'), context('site-medchal'), context('site-benz')],
  } as unknown as PricedSuppliersSelectQueryDto;

  it('lists only our own sites whose catalog sells the item, priced from it', async () => {
    const option = { value: 'sup-wh', label: 'Medchal', additionals: { supplyingSiteId: 'site-medchal' } };
    const outside = { value: 'sup-x', label: 'Acme', additionals: { supplyingSiteId: null, itemPrice: 'own' } };
    const findForPricedSelect = jest.fn().mockResolvedValue({ options: [option, outside], hasMore: false });
    const findCatalogPrices = jest
      .fn()
      .mockResolvedValue([{ supplyingSiteId: 'site-medchal', price: null, note: 'No Cost found for this item.' }]);
    const none = {} as never;
    const service = new PurchasingPickersService(
      none,
      none,
      { findForPricedSelect } as unknown as SuppliersDomainService,
      {
        findSupplierPicker: jest.fn().mockResolvedValue({ itemIds: ['item-1'], onlySupplying: true }),
      } as unknown as PurchasingRulesService,
      none,
      {
        withItemPrice: jest.fn((result: unknown) => Promise.resolve(result)),
      } as unknown as SupplierPickerPricesService,
      none,
      none,
      none,
      {
        findSaleRefusals: jest.fn().mockResolvedValue([null, 'Benz Circle has no catalog to sell from']),
        findCatalogPrices,
      } as unknown as InternalSupplyService,
      {} as never,
      {} as never,
    );
    const result = await service.findSuppliers(priced, [], {
      purchasingOrgId: 'porg-1',
      legalEntityId: '',
      siteId: '',
    });
    expect(findForPricedSelect).toHaveBeenCalledWith(
      priced,
      expect.objectContaining({ supplyingSiteIds: ['site-medchal'], internalOnly: true }),
    );
    expect(findCatalogPrices).toHaveBeenCalledWith(
      expect.objectContaining({ supplyingSites: [context('site-medchal')], receivingSite: context('site-kondapur') }),
      expect.objectContaining({ purchasingOrgId: 'porg-1' }),
    );
    expect(result.options[0].additionals).toMatchObject({
      itemPrice: null,
      itemPriceNote: 'No Cost found for this item.',
    });
    expect(result.options[1]).toEqual(outside);
  });
});
