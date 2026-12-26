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
