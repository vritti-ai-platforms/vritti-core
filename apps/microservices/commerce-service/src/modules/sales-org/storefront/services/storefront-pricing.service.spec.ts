import 'reflect-metadata';
import type { CatalogPricingDomainService } from '@domain/catalogs/services/catalog-pricing.service';
import type { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import type { CustomersDomainService } from '@domain/customers/services/customers.service';
import type { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import type { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { TaxClassMappingRow, TaxRateRow } from '@domain/tax-groups/repositories/tax-resolution.repository';
import { TaxRuleBook } from '@domain/tax-groups/resolution/tax-rule-book';
import type { TaxResolutionDomainService } from '@domain/tax-groups/services/tax-resolution.service';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import type { Catalog } from '@/db/schema';
import { StorefrontPricingService } from './storefront-pricing.service';

const TELANGANA = 'juris-ts';
const KARNATAKA = 'juris-ka';

const site = (siteId: string, registrationId: string | null): NatsSiteContext => ({
  siteId,
  legalEntityId: 'le-sanjeevani',
  currencyCode: 'INR',
  timezone: 'Asia/Kolkata',
  registrationId,
});

const mapping = (overrides: Partial<TaxClassMappingRow> = {}): TaxClassMappingRow => ({
  taxClassId: 'class-medicines',
  taxClassName: 'Medicines',
  taxGroupId: 'group-gst-12',
  taxGroupName: 'GST 12 %',
  treatment: 'TAXABLE',
  maxUnitPrice: null,
  currencyCode: null,
  ...overrides,
});

const rate = (overrides: Partial<TaxRateRow>): TaxRateRow => ({
  taxGroupId: 'group-gst-12',
  taxComponentId: 'comp-igst',
  componentCode: 'igst',
  componentName: 'IGST',
  jurisdictionId: null,
  originJurisdictionId: null,
  jurisdictionCheck: 'DIFFERENT',
  calculation: 'PERCENT',
  base: 'PRICE',
  rate: 12,
  ...overrides,
});

const RATES = [
  rate({ taxComponentId: 'comp-cgst', componentName: 'CGST', jurisdictionCheck: 'SAME', rate: 6 }),
  rate({ taxComponentId: 'comp-sgst', componentName: 'SGST', jurisdictionCheck: 'SAME', rate: 6 }),
  rate({}),
];

const CATALOG = {
  id: 'catalog-retail',
  currencyCode: 'INR',
  salesOrganizationId: 'sanjeevani-sales',
  distributionChannelId: 'retail',
} as Catalog;

function setup(
  options: {
    mappings?: TaxClassMappingRow[];
    rates?: TaxRateRow[];
    customer?: { taxLiability: 'LIABLE' | 'EXEMPT'; isBlocked: boolean };
  } = {},
) {
  const parties = {
    findRegistrationPlaces: jest.fn().mockResolvedValue([
      { id: 'reg-ts', countryCode: 'IN', jurisdictionId: TELANGANA },
      { id: 'reg-ka', countryCode: 'IN', jurisdictionId: KARNATAKA },
    ]),
  };
  const taxResolution = {
    loadRules: jest.fn().mockResolvedValue(
      new TaxRuleBook(options.mappings ?? [mapping()], options.rates ?? RATES, [
        { id: TELANGANA, parentId: null },
        { id: KARNATAKA, parentId: null },
      ]),
    ),
  };
  const customers = { findForChannel: jest.fn().mockResolvedValue(options.customer) };
  const valuation = {
    findPrices: jest.fn((siteId: string) =>
      Promise.resolve(
        new Map(
          siteId === 'site-medchal'
            ? [['paracetamol-tablet', 2000n]]
            : siteId === 'site-muscat'
              ? [['paracetamol-tablet', 100n]]
              : [],
        ),
      ),
    ),
  };
  const exchangeRates = { findRatio: jest.fn().mockResolvedValue(null) };
  const service = new StorefrontPricingService(
    {} as CatalogsDomainService,
    {} as CatalogPricingDomainService,
    parties as unknown as PartiesDomainService,
    taxResolution as unknown as TaxResolutionDomainService,
    customers as unknown as CustomersDomainService,
    valuation as unknown as ItemValuationDomainService,
    {
      runAtSite: jest.fn((_site: unknown, work: () => Promise<unknown>) => work()),
    } as unknown as SiteWorkspacesDomainService,
    exchangeRates as unknown as ExchangeRatesDomainService,
  );
  return { service, parties, taxResolution, customers, valuation, exchangeRates };
}

describe('StorefrontPricingService.taxesFor', () => {
  const sites = [site('site-medchal', 'reg-ts'), site('site-indiranagar', 'reg-ka'), site('site-new', null)];

  it('taxes a line where the site it ships from is registered', async () => {
    const { service } = setup();
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26', 'party-shopper')();
    const fromMedchal = taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' });
    expect(fromMedchal).toEqual([
      {
        maxUnitPrice: null,
        components: [
          { taxComponentId: 'comp-cgst', name: 'CGST', percent: 6 },
          { taxComponentId: 'comp-sgst', name: 'SGST', percent: 6 },
        ],
      },
    ]);
  });

  it('reads the rules of a country once for every site and line', async () => {
    const { service, parties, taxResolution } = setup();
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26', 'party-shopper')();
    taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' });
    taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-indiranagar' });
    expect(parties.findRegistrationPlaces).toHaveBeenCalledTimes(1);
    expect(parties.findRegistrationPlaces).toHaveBeenCalledWith(['reg-ts', 'reg-ka']);
    expect(taxResolution.loadRules).toHaveBeenCalledTimes(1);
    expect(taxResolution.loadRules).toHaveBeenCalledWith({ countryCode: 'IN', taxDate: '2026-12-26' });
  });

  it('finds no tax for a site without a tax registration or a line with no site', async () => {
    const { service } = setup();
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26', 'party-shopper')();
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-new' })).toEqual([]);
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: null })).toEqual([]);
  });

  it('ships a line with no site from the only delivering site', async () => {
    const { service } = setup();
    const taxRatesOf = await service.taxesFor(
      CATALOG,
      [site('site-medchal', 'reg-ts')],
      '2026-12-26',
      'party-shopper',
    )();
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: null })).toHaveLength(1);
  });

  it('leaves a line untaxed when its tax group is taxable without a rate, or holds a rate that is not a percent', async () => {
    const withoutRate = await setup({ rates: [] }).service.taxesFor(CATALOG, sites, '2026-12-26', 'party-shopper')();
    expect(withoutRate({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' })).toEqual([]);
    const perMeasure = await setup({
      rates: [rate({ jurisdictionCheck: null, calculation: 'AMOUNT_PER_MEASURE', rate: null })],
    }).service.taxesFor(CATALOG, sites, '2026-12-26', 'party-shopper')();
    expect(perMeasure({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' })).toEqual([]);
  });

  it('gives an exempt group as a tax of nothing, and each price limit as its own option', async () => {
    const { service } = setup({
      mappings: [
        mapping({ taxGroupId: 'group-nil', treatment: 'EXEMPT', maxUnitPrice: 100000n, currencyCode: 'INR' }),
        mapping(),
      ],
    });
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26', 'party-shopper')();
    const options = taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' });
    expect(options.map((option) => [option.maxUnitPrice, option.components.length])).toEqual([
      [100000n, 0],
      [null, 2],
    ]);
  });

  it('taxes a customer held as tax exempt at nothing, without reading the tax rules', async () => {
    const { service, taxResolution, customers } = setup({ customer: { taxLiability: 'EXEMPT', isBlocked: false } });
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26', 'party-hospital')();
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' })).toEqual([
      { maxUnitPrice: null, components: [] },
    ]);
    expect(customers.findForChannel).toHaveBeenCalledWith('sanjeevani-sales', 'retail', 'party-hospital');
    expect(taxResolution.loadRules).not.toHaveBeenCalled();
  });

  it('refuses a buyer the sales organization has blocked, and lets anyone else through', async () => {
    const blocked = setup({ customer: { taxLiability: 'LIABLE', isBlocked: true } });
    await expect(blocked.service.assertSoldTo(CATALOG, 'party-hospital')).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Customer Blocked' }),
    });
    await expect(setup().service.assertSoldTo(CATALOG, 'party-shopper')).resolves.toBeUndefined();
  });
});

describe('StorefrontPricingService.costsFor', () => {
  const sites = [site('site-medchal', 'reg-ts'), { ...site('site-muscat', null), currencyCode: 'OMR' }];

  it('reads what each site values its own stock at, and nothing from a site in a currency with no rate', async () => {
    const { service, valuation } = setup();
    const costOf = await service.costsFor(
      CATALOG,
      sites,
    )([
      { inventoryItemId: 'paracetamol-tablet', siteId: 'site-medchal' },
      { inventoryItemId: 'paracetamol-tablet', siteId: 'site-muscat' },
    ]);
    expect(costOf({ inventoryItemId: 'paracetamol-tablet', siteId: 'site-medchal' })).toBe(2000n);
    expect(costOf({ inventoryItemId: 'paracetamol-tablet', siteId: 'site-muscat' })).toBeUndefined();
    expect(valuation.findPrices).toHaveBeenCalledTimes(1);
    expect(valuation.findPrices).toHaveBeenCalledWith('site-medchal', ['paracetamol-tablet']);
  });

  it("converts a site's cost in another currency at the sales rate on the day", async () => {
    const { service, exchangeRates } = setup();
    // 0.100 OMR at 1 OMR = 216.50 INR is 21.65 INR
    exchangeRates.findRatio.mockResolvedValue({ fromUnits: 2, toUnits: 433 });
    const costOf = await service.costsFor(
      CATALOG,
      sites,
    )([{ inventoryItemId: 'paracetamol-tablet', siteId: 'site-muscat' }]);
    expect(exchangeRates.findRatio).toHaveBeenCalledWith('SALES', 'OMR', 'INR', expect.any(String));
    expect(costOf({ inventoryItemId: 'paracetamol-tablet', siteId: 'site-muscat' })).toBe(2165n);
  });
});
