import 'reflect-metadata';
import type { CatalogPricingDomainService } from '@domain/catalogs/services/catalog-pricing.service';
import type { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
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

const CATALOG = { id: 'catalog-retail', currencyCode: 'INR' } as Catalog;

function setup(options: { mappings?: TaxClassMappingRow[]; rates?: TaxRateRow[] } = {}) {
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
  const service = new StorefrontPricingService(
    {} as CatalogsDomainService,
    {} as CatalogPricingDomainService,
    parties as unknown as PartiesDomainService,
    taxResolution as unknown as TaxResolutionDomainService,
  );
  return { service, parties, taxResolution };
}

describe('StorefrontPricingService.taxesFor', () => {
  const sites = [site('site-medchal', 'reg-ts'), site('site-indiranagar', 'reg-ka'), site('site-new', null)];

  it('taxes a line where the site it ships from is registered', async () => {
    const { service } = setup();
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26')();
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
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26')();
    taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' });
    taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-indiranagar' });
    expect(parties.findRegistrationPlaces).toHaveBeenCalledTimes(1);
    expect(parties.findRegistrationPlaces).toHaveBeenCalledWith(['reg-ts', 'reg-ka']);
    expect(taxResolution.loadRules).toHaveBeenCalledTimes(1);
    expect(taxResolution.loadRules).toHaveBeenCalledWith({ countryCode: 'IN', taxDate: '2026-12-26' });
  });

  it('finds no tax for a site without a tax registration or a line with no site', async () => {
    const { service } = setup();
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26')();
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-new' })).toEqual([]);
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: null })).toEqual([]);
  });

  it('ships a line with no site from the only delivering site', async () => {
    const { service } = setup();
    const taxRatesOf = await service.taxesFor(CATALOG, [site('site-medchal', 'reg-ts')], '2026-12-26')();
    expect(taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: null })).toHaveLength(1);
  });

  it('leaves a line untaxed when its tax group is taxable without a rate, or holds a rate that is not a percent', async () => {
    const withoutRate = await setup({ rates: [] }).service.taxesFor(CATALOG, sites, '2026-12-26')();
    expect(withoutRate({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' })).toEqual([]);
    const perMeasure = await setup({
      rates: [rate({ jurisdictionCheck: null, calculation: 'AMOUNT_PER_MEASURE', rate: null })],
    }).service.taxesFor(CATALOG, sites, '2026-12-26')();
    expect(perMeasure({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' })).toEqual([]);
  });

  it('gives an exempt group as a tax of nothing, and each price limit as its own option', async () => {
    const { service } = setup({
      mappings: [
        mapping({ taxGroupId: 'group-nil', treatment: 'EXEMPT', maxUnitPrice: 100000n, currencyCode: 'INR' }),
        mapping(),
      ],
    });
    const taxRatesOf = await service.taxesFor(CATALOG, sites, '2026-12-26')();
    const options = taxRatesOf({ taxClassId: 'class-medicines', shipsFromSiteId: 'site-medchal' });
    expect(options.map((option) => [option.maxUnitPrice, option.components.length])).toEqual([
      [100000n, 0],
      [null, 2],
    ]);
  });
});
