import 'reflect-metadata';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { ResolveTaxesInput, ResolveTaxesLineInput } from '../dto/request/resolve-taxes.dto';
import type {
  TaxClassMappingRow,
  TaxJurisdictionLink,
  TaxRateRow,
  TaxResolutionDomainRepository,
} from '../repositories/tax-resolution.repository';
import { TaxResolutionDomainService } from './tax-resolution.service';

const TELANGANA = 'juris-ts';
const KARNATAKA = 'juris-ka';

const mapping = (overrides: Partial<TaxClassMappingRow> = {}): TaxClassMappingRow => ({
  taxClassId: 'class-medicines',
  taxClassName: 'Medicines',
  taxGroupId: 'group-gst-5',
  taxGroupName: 'GST 5 %',
  treatment: 'TAXABLE',
  maxUnitPrice: null,
  currencyCode: null,
  ...overrides,
});

const rate = (overrides: Partial<TaxRateRow> = {}): TaxRateRow => ({
  taxGroupId: 'group-gst-5',
  taxComponentId: 'comp-igst',
  componentCode: 'igst',
  componentName: 'IGST',
  jurisdictionId: null,
  originJurisdictionId: null,
  jurisdictionCheck: 'DIFFERENT',
  calculation: 'PERCENT',
  base: 'PRICE',
  rate: 5,
  ...overrides,
});

const gst5Rates = (): TaxRateRow[] => [
  rate({
    taxComponentId: 'comp-cgst',
    componentCode: 'cgst',
    componentName: 'CGST',
    jurisdictionCheck: 'SAME',
    rate: 2.5,
  }),
  rate({
    taxComponentId: 'comp-sgst',
    componentCode: 'sgst',
    componentName: 'SGST/UTGST',
    jurisdictionCheck: 'SAME',
    rate: 2.5,
  }),
  rate(),
];

const line = (overrides: Partial<ResolveTaxesLineInput> = {}): ResolveTaxesLineInput => ({
  inventoryItemId: 'item-1',
  itemName: 'Dolo 650',
  taxClassId: 'class-medicines',
  unitPrice: 10000n,
  taxableValue: 100000n,
  ...overrides,
});

const input = (overrides: Partial<ResolveTaxesInput> = {}): ResolveTaxesInput => ({
  countryCode: 'IN',
  taxDate: '2026-12-15',
  currencyCode: 'INR',
  originJurisdictionId: TELANGANA,
  placeOfSupplyJurisdictionId: KARNATAKA,
  lines: [line()],
  ...overrides,
});

function setup(options: { mappings?: TaxClassMappingRow[]; rates?: TaxRateRow[]; links?: TaxJurisdictionLink[] }) {
  const repository = {
    findClassMappings: jest.fn().mockResolvedValue(options.mappings ?? [mapping()]),
    findRates: jest.fn().mockResolvedValue(options.rates ?? gst5Rates()),
    findJurisdictionLinks: jest.fn().mockResolvedValue(
      options.links ?? [
        { id: TELANGANA, parentId: null },
        { id: KARNATAKA, parentId: null },
      ],
    ),
  };
  const service = new TaxResolutionDomainService(repository as unknown as TaxResolutionDomainRepository);
  return { service, repository };
}

async function refusal(promise: Promise<unknown>): Promise<BadRequestException> {
  try {
    await promise;
  } catch (error) {
    return error as BadRequestException;
  }
  throw new Error('Expected a refusal');
}

describe('TaxResolutionDomainService', () => {
  it('charges the components for a different jurisdiction when the seller and the place of supply differ', async () => {
    const { service } = setup({});
    const [resolved] = await service.resolve(input());
    expect(resolved.taxes.map((tax) => [tax.componentName, tax.rate, tax.taxAmount])).toEqual([
      ['IGST', '5.0000', 5000n],
    ]);
    expect(resolved.taxAmount).toBe(5000n);
    expect(resolved.taxGroupId).toBe('group-gst-5');
  });

  it('charges the components for the same jurisdiction when both are in one', async () => {
    const { service } = setup({});
    const [resolved] = await service.resolve(input({ placeOfSupplyJurisdictionId: TELANGANA }));
    expect(resolved.taxes.map((tax) => [tax.componentName, tax.rate, tax.taxAmount])).toEqual([
      ['CGST', '2.5000', 2500n],
      ['SGST/UTGST', '2.5000', 2500n],
    ]);
    expect(resolved.taxAmount).toBe(5000n);
  });

  it('rounds each component half up per line', async () => {
    const { service } = setup({});
    const [first, second] = await service.resolve(
      input({
        placeOfSupplyJurisdictionId: TELANGANA,
        lines: [line({ taxableValue: 1010n }), line({ inventoryItemId: 'item-2', taxableValue: 1030n })],
      }),
    );
    // 2.5 % of 10.10 = 0.2525 → 0.25; of 10.30 = 0.2575 → 0.26
    expect(first.taxes.map((tax) => tax.taxAmount)).toEqual([25n, 25n]);
    expect(second.taxes.map((tax) => tax.taxAmount)).toEqual([26n, 26n]);
    expect(first.taxAmount + second.taxAmount).toBe(102n);
  });

  it('rounds an exact half up', async () => {
    const { service } = setup({});
    const [resolved] = await service.resolve(input({ lines: [line({ taxableValue: 10n })] }));
    // 5 % of 0.10 = 0.005 → 0.01
    expect(resolved.taxAmount).toBe(1n);
  });

  it('refuses naming every item without a tax class or a rate', async () => {
    const { service } = setup({ mappings: [mapping()], rates: [] });
    const error = await refusal(
      service.resolve(
        input({ lines: [line({ itemName: 'Sunscreen', taxClassId: null }), line({ inventoryItemId: 'item-2' })] }),
      ),
    );
    expect(error).toBeInstanceOf(BadRequestException);
    const body = error.getResponse() as { label: string; detail: string; errors: { field: string; message: string }[] };
    expect(body.label).toBe('No Tax Rate');
    expect(body.detail).toContain('Sunscreen (no tax class)');
    expect(body.detail).toContain('Dolo 650 (its tax group has no rate in force)');
    expect(body.errors).toEqual([
      { field: 'lines.0.inventoryItemId', message: 'No tax class' },
      { field: 'lines.1.inventoryItemId', message: 'No tax rate' },
    ]);
  });

  it('refuses an item whose class has no group in the country', async () => {
    const { service } = setup({ mappings: [] });
    const error = await refusal(service.resolve(input()));
    expect((error.getResponse() as { errors: { message: string }[] }).errors).toEqual([
      { field: 'lines.0.inventoryItemId', message: 'No tax group' },
    ]);
  });

  it('taxes nothing on an exempt group without rates', async () => {
    const { service } = setup({ mappings: [mapping({ treatment: 'EXEMPT', taxGroupId: 'group-nil' })], rates: [] });
    const [resolved] = await service.resolve(input());
    expect(resolved.taxes).toEqual([]);
    expect(resolved.taxAmount).toBe(0n);
  });

  it('refuses amount-per-measure rates', async () => {
    const { service } = setup({ rates: [rate({ calculation: 'AMOUNT_PER_MEASURE', rate: null })] });
    const error = await refusal(service.resolve(input()));
    expect((error.getResponse() as { errors: { message: string }[] }).errors[0].message).toBe('Unsupported tax rate');
  });

  it('prefers the most specific jurisdiction for a component', async () => {
    const { service } = setup({
      links: [
        { id: 'juris-district', parentId: KARNATAKA },
        { id: KARNATAKA, parentId: null },
      ],
      rates: [rate({ rate: 5 }), rate({ jurisdictionId: KARNATAKA, rate: 12 })],
    });
    const [resolved] = await service.resolve(input({ placeOfSupplyJurisdictionId: 'juris-district' }));
    expect(resolved.taxes.map((tax) => tax.rate)).toEqual(['12.0000']);
  });

  it('uses the tightest price limit the unit price is within', async () => {
    const { service, repository } = setup({
      mappings: [
        mapping({ taxGroupId: 'group-gst-18' }),
        mapping({ taxGroupId: 'group-gst-5', maxUnitPrice: 250000n, currencyCode: 'INR' }),
      ],
      rates: [...gst5Rates(), rate({ taxGroupId: 'group-gst-18', rate: 18 })],
    });
    const [cheap] = await service.resolve(input({ lines: [line({ unitPrice: 200000n })] }));
    expect(cheap.taxGroupId).toBe('group-gst-5');
    const [dear] = await service.resolve(input({ lines: [line({ unitPrice: 300000n })] }));
    expect(dear.taxGroupId).toBe('group-gst-18');
    expect(repository.findClassMappings).toHaveBeenCalledWith('IN', ['class-medicines'], '2026-12-15');
  });

  it('prefers a rate for where the line ships from over one for anywhere', async () => {
    const { service } = setup({
      rates: [rate({ rate: 5 }), rate({ originJurisdictionId: TELANGANA, rate: 3 })],
    });
    const [fromTelangana] = await service.resolve(input());
    expect(fromTelangana.taxes.map((tax) => tax.rate)).toEqual(['3.0000']);
  });

  it('leaves out a rate for another place the line could ship from', async () => {
    const { service } = setup({
      rates: [rate({ rate: 5 }), rate({ originJurisdictionId: KARNATAKA, rate: 3 })],
    });
    const [fromTelangana] = await service.resolve(input());
    expect(fromTelangana.taxes.map((tax) => tax.rate)).toEqual(['5.0000']);
  });

  it('reads the rules of every class once and taxes any number of lines from them', async () => {
    const { service, repository } = setup({});
    const rules = await service.loadRules({ countryCode: 'IN', taxDate: '2026-12-15' });
    const query = {
      taxClassId: 'class-medicines',
      currencyCode: 'INR',
      originJurisdictionId: TELANGANA,
      placeOfSupplyJurisdictionId: TELANGANA,
    };
    expect(rules.optionsFor(query)[0].rates.map((row) => row.componentName)).toEqual(['CGST', 'SGST/UTGST']);
    expect(rules.optionsFor({ ...query, placeOfSupplyJurisdictionId: KARNATAKA })[0].rates).toHaveLength(1);
    expect(repository.findClassMappings).toHaveBeenCalledTimes(1);
    expect(repository.findClassMappings).toHaveBeenCalledWith('IN', undefined, '2026-12-15');
    expect(repository.findRates).toHaveBeenCalledTimes(1);
  });
});
