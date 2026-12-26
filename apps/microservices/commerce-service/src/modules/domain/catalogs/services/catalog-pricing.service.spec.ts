import 'reflect-metadata';
import type {
  CatalogPricingDomainRepository,
  MeasureUnitRow,
  VariantContentRow,
} from '../repositories/catalog-pricing.repository';
import { CatalogPricingDomainService } from './catalog-pricing.service';
import type { CatalogsDomainService } from './catalogs.service';

// The organization's weights are kept in a dimension whose base unit is the kilogram, with the gram derived from it;
// its volumes in one whose base unit is the litre
const KG: MeasureUnitRow = { uomId: 'kg', measure: 'WEIGHT', measureBaseSize: '1000.000000', baseUomQty: 1, uomQty: 1 };
const G: MeasureUnitRow = {
  uomId: 'g',
  measure: 'WEIGHT',
  measureBaseSize: '1000.000000',
  baseUomQty: 1,
  uomQty: 1000,
};
const LITRE: MeasureUnitRow = {
  uomId: 'l',
  measure: 'VOLUME',
  measureBaseSize: '1000.000000',
  baseUomQty: 1,
  uomQty: 1,
};

const content = (overrides: Partial<VariantContentRow> = {}): VariantContentRow => ({
  offeringVariantId: 'strip-of-10',
  inventoryItemId: 'paracetamol-tablet',
  quantity: '1.000',
  stockUnitsPerItemUnit: '10',
  itemWeight: 1.2,
  itemNetWeight: 1,
  itemVolume: 3,
  packWeight: null,
  packVolume: null,
  ...overrides,
});

function setup(units: MeasureUnitRow[], contents: VariantContentRow[]) {
  const repository = {
    findMeasureUnits: jest.fn().mockResolvedValue(units),
    findVariantContents: jest.fn().mockResolvedValue(contents),
  };
  const service = new CatalogPricingDomainService(
    repository as unknown as CatalogPricingDomainRepository,
    {} as CatalogsDomainService,
  );
  return { service, repository };
}

describe('CatalogPricingDomainService.measuresPerSalesUnit', () => {
  it('weighs a sales unit from its item, for the stock units it holds, in each weight and volume unit', async () => {
    // One strip is 10 tablets of 1.2 g each with packaging, 1 g without, 3 ml each
    const { service } = setup([KG, G, LITRE], [content()]);
    const measures = (await service.measuresPerSalesUnit(['strip-of-10'], ['kg', 'g', 'l', null])).get('strip-of-10');
    expect(measures?.GROSS_WEIGHT.get('g')).toBe('12');
    expect(measures?.GROSS_WEIGHT.get('kg')).toBe('0.012');
    expect(measures?.NET_WEIGHT.get('g')).toBe('10');
    expect(measures?.VOLUME.get('l')).toBe('0.03');
    expect(measures?.VOLUME.has('kg')).toBe(false);
  });

  it("counts a pack's own weight and volume in place of its contents', and never for the net weight", async () => {
    const { service } = setup([G, LITRE], [content({ packWeight: 15, packVolume: 40 })]);
    const measures = (await service.measuresPerSalesUnit(['strip-of-10'], ['g', 'l'])).get('strip-of-10');
    expect(measures?.GROSS_WEIGHT.get('g')).toBe('15');
    expect(measures?.NET_WEIGHT.get('g')).toBe('10');
    expect(measures?.VOLUME.get('l')).toBe('0.04');
  });

  it('adds up the items of a variant made of several', async () => {
    const { service } = setup(
      [G],
      [content(), content({ quantity: '2.000', stockUnitsPerItemUnit: '1', itemWeight: 50, itemNetWeight: 45 })],
    );
    const measures = (await service.measuresPerSalesUnit(['strip-of-10'], ['g'])).get('strip-of-10');
    expect(measures?.GROSS_WEIGHT.get('g')).toBe('112');
    expect(measures?.NET_WEIGHT.get('g')).toBe('100');
  });

  it('leaves out a figure one of the items does not have, and a variant made of nothing', async () => {
    const { service } = setup([G, LITRE], [content(), content({ itemNetWeight: null, itemVolume: null })]);
    const measures = await service.measuresPerSalesUnit(['strip-of-10', 'service'], ['g', 'l']);
    expect(measures.get('strip-of-10')?.GROSS_WEIGHT.get('g')).toBe('24');
    expect(measures.get('strip-of-10')?.NET_WEIGHT.has('g')).toBe(false);
    expect(measures.get('strip-of-10')?.VOLUME.has('l')).toBe(false);
    expect(measures.get('service')?.GROSS_WEIGHT.has('g')).toBe(false);
  });

  it('reads no item when none of the units is a weight or a volume', async () => {
    const { service, repository } = setup([], []);
    await service.measuresPerSalesUnit(['strip-of-10'], ['strip']);
    expect(repository.findVariantContents).not.toHaveBeenCalled();
  });
});

describe('CatalogPricingDomainService.priceVariants', () => {
  const element = (id: string, source: 'MRP' | 'COST') => ({
    id,
    name: id,
    kind: 'PRICE' as const,
    source,
    calculation: 'AMOUNT_PER_UNIT' as const,
    scaleBasis: 'NONE' as const,
    scaleType: null,
    search: [],
  });
  const stepOf = (stepNumber: number, of: ReturnType<typeof element>) => ({
    stepNumber,
    kind: 'ELEMENT' as const,
    element: of,
    label: null,
    fromStepNumber: null,
    toStepNumber: null,
    isManual: false,
    isRequired: false,
    isStatistical: false,
  });
  // A strip of 10 tablets
  const listing = {
    listingId: 'listing-1',
    offeringVariantId: 'strip-of-10',
    offeringId: 'paracetamol',
    code: 'para-650-strip',
    offeringName: 'Paracetamol 650 mg',
    salesUomId: 'strip',
    taxClassId: 'class-medicines',
    categoryId: null,
    isSellable: true,
    deliveringSiteId: 'site-medchal',
  };

  function pricing(
    source: 'MRP' | 'COST',
    contents: VariantContentRow[],
    mrp: { amount: bigint; currency: string } | null = { amount: 2450n, currency: 'INR' },
  ) {
    const repository = {
      findListings: jest
        .fn()
        .mockResolvedValue([
          { ...listing, mrpAmount: mrp ? mrp.amount : null, mrpCurrencyCode: mrp ? mrp.currency : null },
        ]),
      findSchemeSteps: jest.fn().mockResolvedValue([stepOf(10, element(source === 'MRP' ? 'MRP' : 'Cost', source))]),
      findExclusions: jest.fn().mockResolvedValue([]),
      findPriceListIds: jest.fn().mockResolvedValue([]),
      findCategoryChains: jest.fn().mockResolvedValue(new Map()),
      findRecords: jest.fn().mockResolvedValue([]),
      findUnitSizes: jest.fn().mockResolvedValue([]),
      findMeasureUnits: jest.fn().mockResolvedValue([]),
      findVariantContents: jest.fn().mockResolvedValue(contents),
    };
    const catalogs = { requireCatalog: jest.fn().mockResolvedValue({ id: 'catalog-1', currencyCode: 'INR' }) };
    const service = new CatalogPricingDomainService(
      repository as unknown as CatalogPricingDomainRepository,
      catalogs as unknown as CatalogsDomainService,
    );
    const costs = jest.fn(() =>
      Promise.resolve(({ inventoryItemId, siteId }: { inventoryItemId: string; siteId: string }) =>
        inventoryItemId === 'paracetamol-tablet' && siteId === 'site-medchal' ? 200n : undefined,
      ),
    );
    const run = (quantity: number) =>
      service.priceVariants({
        catalogId: 'catalog-1',
        partyId: null,
        siteId: null,
        onDate: '2026-12-26',
        lines: [{ code: 'para-650-strip', quantity }],
        taxes: () => Promise.resolve(() => []),
        costs,
      });
    return { run, costs, repository };
  }

  it('prices from the MRP of one sales unit the variant holds, without reading what it is made of', async () => {
    const { run, costs, repository } = pricing('MRP', [content()]);
    const price = (await run(2)).listings.get('para-650-strip')?.price;
    // 24.50 a strip; two strips are 49.00
    expect(price).toMatchObject({ priced: true, unitPrice: 2450n, netValue: 4900n });
    expect(repository.findVariantContents).not.toHaveBeenCalled();
    expect(costs).not.toHaveBeenCalled();
  });

  it('has no MRP for a variant that holds none, or one in another currency than the catalog', async () => {
    expect((await pricing('MRP', [content()], null).run(1)).listings.get('para-650-strip')?.price).toMatchObject({
      priced: false,
    });
    const omr = pricing('MRP', [content()], { amount: 100n, currency: 'OMR' });
    expect((await omr.run(1)).listings.get('para-650-strip')?.price).toMatchObject({ priced: false });
  });

  it('costs one sales unit at what the shipping site values the stock it holds', async () => {
    const { run, costs } = pricing('COST', [content()]);
    const price = (await run(3)).listings.get('para-650-strip')?.price;
    // 10 tablets valued at 2.00 each is 20.00 a strip
    expect(price).toMatchObject({ priced: true, unitPrice: 2000n, netValue: 6000n });
    expect(costs).toHaveBeenCalledWith([{ inventoryItemId: 'paracetamol-tablet', siteId: 'site-medchal' }]);
  });

  it('has no cost when the site has never valued one of the items', async () => {
    const { run } = pricing('COST', [content(), content({ inventoryItemId: 'measuring-cup' })]);
    expect((await run(1)).listings.get('para-650-strip')?.price).toMatchObject({ priced: false });
  });
});
