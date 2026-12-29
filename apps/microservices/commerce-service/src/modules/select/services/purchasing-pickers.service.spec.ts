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

  function setupTerms(purchasingRules = {}) {
    const findForTermsSelect = jest.fn().mockResolvedValue({ options: [], hasMore: false });
    const none = {} as never;
    const service = new PurchasingPickersService(
      none,
      none,
      { findForTermsSelect } as unknown as SuppliersDomainService,
      purchasingRules as unknown as PurchasingRulesService,
      none,
      none,
      none,
      {
        findDetailOrThrow: jest.fn().mockResolvedValue({ id: 'pur-1', purchasingOrganizationId: 'porg-2' }),
      } as never,
      none,
      none,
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

  it("lists for a purchase's quotation request who can quote its items at any of its sites", async () => {
    const itemsToQuote = [
      { siteId: 'site-1', ruledItemIds: ['item-1'], openItemIds: [] },
      { siteId: 'site-2', ruledItemIds: [], openItemIds: ['item-2'] },
    ];
    const findItemsToQuote = jest.fn().mockResolvedValue(itemsToQuote);
    const { service, findForTermsSelect } = setupTerms({ findItemsToQuote });
    const query = { mode: SupplierSelectModeValues.QUOTATION_REQUEST, purchaseId: 'pur-1' } as never;
    await service.findSuppliers(query, [], inPurchasingOrg);
    expect(findItemsToQuote).toHaveBeenCalledWith('pur-1');
    expect(findForTermsSelect).toHaveBeenCalledWith(query, {
      ...standing('porg-2', 'ORDERABLE'),
      outsideOnly: true,
      itemsToQuote,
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
