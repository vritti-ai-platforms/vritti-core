import {
  PriceCalculationValues,
  PriceElementKindValues,
  PriceElementSourceValues,
  type PriceKeyField,
  PriceKeyFieldValues,
  PriceScaleBasisValues,
  PriceScaleTypeValues,
  PricingSchemeStepKindValues,
} from '@/db/schema';
import {
  type EngineBuyer,
  type EngineElement,
  type EngineLine,
  type EngineRecord,
  type EngineStep,
  priceLine,
} from './price-engine';

const { CUSTOMER, SITE, PRICE_LIST, ITEM, CATEGORY } = PriceKeyFieldValues;
const exclusive = (...keyFields: PriceKeyField[]) => ({ keyFields, isExclusive: true });
const SEARCH = [
  exclusive(CUSTOMER, ITEM),
  exclusive(SITE, ITEM),
  exclusive(PRICE_LIST, ITEM),
  exclusive(ITEM),
  exclusive(CATEGORY),
  exclusive(),
];

const element = (id: string, overrides: Partial<EngineElement>): EngineElement => ({
  id,
  name: id,
  kind: PriceElementKindValues.PRICE,
  source: PriceElementSourceValues.RECORD,
  calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
  scaleBasis: PriceScaleBasisValues.NONE,
  scaleType: null,
  search: SEARCH,
  ...overrides,
});

const PRICE = element('Price', {});
const MRP = element('MRP', { source: PriceElementSourceValues.MRP, search: [] });
const COST = element('Cost', { source: PriceElementSourceValues.COST, search: [] });
const TRADE = element('Trade discount', {
  kind: PriceElementKindValues.DISCOUNT,
  calculation: PriceCalculationValues.PERCENT,
});
const SCHEME_DISCOUNT = element('Scheme discount', {
  kind: PriceElementKindValues.DISCOUNT,
  calculation: PriceCalculationValues.PERCENT,
});
const MARKUP = element('Markup', {
  kind: PriceElementKindValues.SURCHARGE,
  calculation: PriceCalculationValues.PERCENT,
});

const step = (
  stepNumber: number,
  of: EngineElement,
  fromStepNumber: number | null = null,
  toStepNumber: number | null = null,
): EngineStep => ({
  stepNumber,
  kind: PricingSchemeStepKindValues.ELEMENT,
  element: of,
  label: null,
  fromStepNumber,
  toStepNumber,
  isManual: false,
  isRequired: false,
  isStatistical: false,
});
const subtotal = (
  stepNumber: number,
  fromStepNumber: number | null = null,
  toStepNumber: number | null = null,
): EngineStep => ({
  stepNumber,
  kind: PricingSchemeStepKindValues.SUBTOTAL,
  element: null,
  label: 'Net price',
  fromStepNumber,
  toStepNumber,
  isManual: false,
  isRequired: false,
  isStatistical: false,
});

// The key a record's filled columns give it, in the fields' own order
const keyOf = (keys: Partial<EngineRecord>): PriceKeyField[] => [
  ...(keys.partyId ? [CUSTOMER] : []),
  ...(keys.siteId ? [SITE] : []),
  ...(keys.priceListId ? [PRICE_LIST] : []),
  ...(keys.offeringVariantId ? [ITEM] : []),
  ...(keys.categoryId ? [CATEGORY] : []),
  ...(keys.taxClassId ? [PriceKeyFieldValues.ITEM_TAX_CLASS] : []),
];

const record = (id: string, of: EngineElement, overrides: Partial<EngineRecord>): EngineRecord => ({
  id,
  priceElementId: of.id,
  keyFields: keyOf(overrides),
  partyId: null,
  siteId: null,
  priceListId: null,
  offeringVariantId: null,
  categoryId: null,
  taxClassId: null,
  amount: null,
  percent: null,
  perQuantity: '1',
  uomId: overrides.amount === undefined || overrides.amount === null ? null : 'strip',
  scaleUomId: overrides.scales && overrides.scales.length > 0 ? 'strip' : null,
  scaleType: overrides.scales && overrides.scales.length > 0 ? PriceScaleTypeValues.FROM : null,
  scales: [],
  ...overrides,
});

const BUYER: EngineBuyer = { partyId: 'sheshu', siteId: 'suchitra', priceListIds: ['city-outlets'] };
const LINE: EngineLine = {
  offeringVariantId: 'paracetamol',
  taxClassId: 'medicines-class',
  taxRates: [],
  quantity: '1',
  // Sold by the strip; a box holds 10 strips
  unitsPerSalesUnit: new Map([
    ['strip', '1'],
    ['box', '0.1'],
  ]),
  // A strip weighs 12 g with its foil and holds 10 g of tablets; it fills 30 ml
  measuresPerSalesUnit: {
    GROSS_WEIGHT: new Map([
      ['g', '12'],
      ['kg', '0.012'],
    ]),
    NET_WEIGHT: new Map([
      ['g', '10'],
      ['kg', '0.01'],
    ]),
    VOLUME: new Map([['ml', '30']]),
  },
  categoryIds: ['tablets', 'medicines'],
  mrp: 3000n,
  cost: 2000n,
};

describe('priceLine', () => {
  it('takes MRP and a category discount off it', () => {
    const result = priceLine(
      [step(10, MRP), step(20, TRADE, 10), subtotal(30)],
      [record('r1', TRADE, { categoryId: 'tablets', percent: 18 })],
      BUYER,
      LINE,
    );
    expect(result).toMatchObject({ priced: true, unitPrice: 2460n });
    expect(result.steps.map((entry) => entry.value)).toEqual([3000n, -540n, 2460n]);
  });

  it('takes each percent from the step it names, not from the running price', () => {
    const result = priceLine(
      [step(10, MRP), step(20, TRADE, 10), step(30, SCHEME_DISCOUNT, 10)],
      [
        record('r1', TRADE, { percent: 10 }),
        record('r2', SCHEME_DISCOUNT, { offeringVariantId: 'paracetamol', percent: 5 }),
      ],
      BUYER,
      LINE,
    );
    expect(result).toMatchObject({ priced: true, unitPrice: 2550n });
  });

  it('takes a percent from a subtotal when the step names one', () => {
    const result = priceLine(
      [step(10, MRP), step(20, TRADE, 10), subtotal(30), step(40, SCHEME_DISCOUNT, 30)],
      [record('r1', TRADE, { percent: 10 }), record('r2', SCHEME_DISCOUNT, { percent: 5 })],
      BUYER,
      LINE,
    );
    expect(result).toMatchObject({ priced: true, unitPrice: 2565n });
  });

  it('adds a markup to the cost', () => {
    const result = priceLine(
      [step(10, COST), step(20, MARKUP, 10)],
      [record('r1', MARKUP, { percent: 10 })],
      BUYER,
      LINE,
    );
    expect(result).toMatchObject({ priced: true, unitPrice: 2200n });
  });

  it('prefers the customer, then the site, then the price list, then everyone', () => {
    const records = [
      record('everyone', PRICE, { offeringVariantId: 'paracetamol', amount: 2100n }),
      record('list', PRICE, { offeringVariantId: 'paracetamol', priceListId: 'city-outlets', amount: 2200n }),
      record('site', PRICE, { offeringVariantId: 'paracetamol', siteId: 'suchitra', amount: 2300n }),
      record('customer', PRICE, { offeringVariantId: 'paracetamol', partyId: 'sheshu', amount: 2400n }),
    ];
    const priceOf = (buyer: EngineBuyer) => priceLine([step(10, PRICE)], records, buyer, LINE);
    expect(priceOf(BUYER)).toMatchObject({ unitPrice: 2400n });
    expect(priceOf({ ...BUYER, partyId: null })).toMatchObject({ unitPrice: 2300n });
    expect(priceOf({ ...BUYER, partyId: null, siteId: null })).toMatchObject({ unitPrice: 2200n });
    expect(priceOf({ partyId: null, siteId: null, priceListIds: [] })).toMatchObject({ unitPrice: 2100n });
  });

  it('falls back from the item to its nearest category and then to everything', () => {
    const records = [
      record('all', TRADE, { percent: 5 }),
      record('medicines', TRADE, { categoryId: 'medicines', percent: 10 }),
      record('tablets', TRADE, { categoryId: 'tablets', percent: 18 }),
    ];
    const scheme = [step(10, MRP), step(20, TRADE, 10)];
    expect(priceLine(scheme, records, BUYER, LINE)).toMatchObject({ unitPrice: 2460n });
    expect(priceLine(scheme, records, BUYER, { ...LINE, categoryIds: ['syrups', 'medicines'] })).toMatchObject({
      unitPrice: 2700n,
    });
    expect(priceLine(scheme, records, BUYER, { ...LINE, categoryIds: [] })).toMatchObject({ unitPrice: 2850n });
  });

  it('skips a discount with no record', () => {
    expect(priceLine([step(10, MRP), step(20, TRADE, 10)], [], BUYER, LINE)).toMatchObject({ unitPrice: 3000n });
  });

  it('gives no price when no price step has a value', () => {
    const result = priceLine([step(10, MRP), step(20, TRADE, 10)], [], BUYER, { ...LINE, mrp: null });
    expect(result).toEqual({ priced: false, reason: 'No MRP found for this item.', steps: [] });
  });

  it('refuses discounts that exceed the price', () => {
    const fixedOff = element('Fixed off', { kind: PriceElementKindValues.DISCOUNT });
    const result = priceLine(
      [step(10, MRP), step(20, fixedOff)],
      [record('r1', fixedOff, { amount: 4000n })],
      BUYER,
      LINE,
    );
    expect(result).toMatchObject({ priced: false });
  });

  it('rounds a percent half up to the minor unit', () => {
    const result = priceLine([step(10, MRP), step(20, TRADE, 10)], [record('r1', TRADE, { percent: 12.5 })], BUYER, {
      ...LINE,
      mrp: 1004n,
    });
    expect(result).toMatchObject({ unitPrice: 878n });
  });
  describe('line values', () => {
    it('works every step out for the whole quantity and rounds once per step', () => {
      // 9 × 24.50 = 220.50; 5% of 220.50 = 11.025, rounded to 11.03; net 209.47, where per unit it would be 209.43
      const result = priceLine(
        [step(10, MRP), step(20, TRADE, 10), subtotal(30)],
        [record('r1', TRADE, { percent: 5 })],
        BUYER,
        { ...LINE, mrp: 2450n, quantity: '9' },
      );
      expect(result).toMatchObject({ priced: true, netValue: 20947n, unitPrice: 2327n });
      expect(result.steps.map((entry) => entry.value)).toEqual([22050n, -1103n, 20947n]);
      expect(result.steps[0].rate).toBe(2450n);
    });

    it('gives the same value and unit price for a quantity of one', () => {
      const result = priceLine([step(10, MRP)], [], BUYER, LINE);
      expect(result).toMatchObject({ priced: true, netValue: 3000n, unitPrice: 3000n });
    });
  });

  describe('units', () => {
    it('prices from a record entered per box when the line is in strips', () => {
      // 950.00 per box of 10 strips; 30 strips are 3 boxes
      const result = priceLine([step(10, PRICE)], [record('r1', PRICE, { amount: 95000n, uomId: 'box' })], BUYER, {
        ...LINE,
        quantity: '30',
      });
      expect(result).toMatchObject({ priced: true, netValue: 285000n, unitPrice: 9500n });
    });

    it('prices from an amount entered for several units at once', () => {
      // 250.00 per 3 strips; 9 strips
      const result = priceLine([step(10, PRICE)], [record('r1', PRICE, { amount: 25000n, perQuantity: '3' })], BUYER, {
        ...LINE,
        quantity: '9',
      });
      expect(result).toMatchObject({ priced: true, netValue: 75000n });
    });

    it('counts a scale in its own unit', () => {
      const scaled = element('Scaled price', { scaleBasis: PriceScaleBasisValues.QUANTITY });
      const boxScale = record('r1', scaled, {
        amount: 10000n,
        scaleUomId: 'box',
        scales: [{ level: '2.000', amount: 9000n, percent: null }],
      });
      const at = (quantity: string) => priceLine([step(10, scaled)], [boxScale], BUYER, { ...LINE, quantity });
      expect(at('19')).toMatchObject({ unitPrice: 10000n });
      expect(at('20')).toMatchObject({ unitPrice: 9000n });
    });

    it('passes over a record in a unit the item cannot be converted to', () => {
      const result = priceLine(
        [step(10, PRICE)],
        [
          record('r1', PRICE, { offeringVariantId: 'paracetamol', amount: 50000n, uomId: 'carton' }),
          record('r2', PRICE, { amount: 2000n }),
        ],
        BUYER,
        LINE,
      );
      expect(result).toMatchObject({ priced: true, unitPrice: 2000n });
      expect(result.steps[0].recordId).toBe('r2');
    });
  });

  describe('weight and volume', () => {
    const FREIGHT = element('Freight', {
      kind: PriceElementKindValues.SURCHARGE,
      calculation: PriceCalculationValues.AMOUNT_PER_GROSS_WEIGHT,
    });
    const price = record('p', PRICE, { amount: 10000n });

    it('charges an amount per gross weight for what the line weighs with its packaging', () => {
      // 50.00 per kg; 100 strips weigh 1.2 kg
      const freight = record('f', FREIGHT, { amount: 5000n, uomId: 'kg' });
      const result = priceLine([step(10, PRICE), step(20, FREIGHT)], [price, freight], BUYER, {
        ...LINE,
        quantity: '100',
      });
      expect(result).toMatchObject({ priced: true, netValue: 1006000n });
      expect(result.steps[1]).toMatchObject({ name: 'Freight', value: 6000n, rate: 5000n });
    });

    it("charges an amount per net weight and per volume in the record's own unit and quantity", () => {
      const perNet = element('Duty', {
        kind: PriceElementKindValues.SURCHARGE,
        calculation: PriceCalculationValues.AMOUNT_PER_NET_WEIGHT,
      });
      const perVolume = element('Handling', {
        kind: PriceElementKindValues.SURCHARGE,
        calculation: PriceCalculationValues.AMOUNT_PER_VOLUME,
      });
      // 2.00 per 100 g of contents: 100 strips hold 1,000 g. 1.00 per 250 ml: they fill 3,000 ml
      const result = priceLine(
        [step(10, PRICE), step(20, perNet), step(30, perVolume)],
        [
          price,
          record('d', perNet, { amount: 200n, uomId: 'g', perQuantity: '100' }),
          record('h', perVolume, { amount: 100n, uomId: 'ml', perQuantity: '250' }),
        ],
        BUYER,
        { ...LINE, quantity: '100' },
      );
      expect(result.steps.map((entry) => entry.value)).toEqual([1000000n, 2000n, 1200n]);
    });

    it('passes over a record by weight when the weight of the line is not known', () => {
      const freight = record('f', FREIGHT, { amount: 5000n, uomId: 'kg' });
      const result = priceLine([step(10, PRICE), step(20, FREIGHT)], [price, freight], BUYER, {
        ...LINE,
        measuresPerSalesUnit: { GROSS_WEIGHT: new Map(), NET_WEIGHT: new Map(), VOLUME: new Map() },
      });
      expect(result.steps).toHaveLength(1);
      expect(result).toMatchObject({ priced: true, netValue: 10000n });
    });

    it("picks the scale by what the line weighs, in the scale's own unit", () => {
      const scaled = element('Freight by weight', {
        kind: PriceElementKindValues.SURCHARGE,
        calculation: PriceCalculationValues.AMOUNT_PER_GROSS_WEIGHT,
        scaleBasis: PriceScaleBasisValues.GROSS_WEIGHT,
      });
      // 50.00 per kg, 40.00 per kg from 1 kg
      const freight = record('f', scaled, {
        amount: 5000n,
        uomId: 'kg',
        scaleUomId: 'g',
        scales: [{ level: '1000.000', amount: 4000n, percent: null }],
      });
      const at = (quantity: string) =>
        priceLine([step(10, PRICE), step(20, scaled)], [price, freight], BUYER, { ...LINE, quantity }).steps[1];
      // 50 strips weigh 0.6 kg; 100 strips weigh 1.2 kg
      expect(at('50')).toMatchObject({ value: 3000n, appliedScaleLevel: null });
      expect(at('100')).toMatchObject({ value: 4800n, appliedScaleLevel: '1000.000' });
    });

    it('scales a percent by the volume of the line', () => {
      const bulky = element('Bulk discount', {
        kind: PriceElementKindValues.DISCOUNT,
        calculation: PriceCalculationValues.PERCENT,
        scaleBasis: PriceScaleBasisValues.VOLUME,
      });
      const discount = record('b', bulky, {
        percent: 2,
        scaleUomId: 'ml',
        scales: [{ level: '3000.000', amount: null, percent: 5 }],
      });
      const result = priceLine([step(10, PRICE), step(20, bulky, 10)], [price, discount], BUYER, {
        ...LINE,
        quantity: '100',
      });
      expect(result).toMatchObject({ netValue: 950000n });
    });
  });

  describe('ranges of steps', () => {
    const records = [
      record('r1', TRADE, { percent: 10 }),
      record('r2', SCHEME_DISCOUNT, { percent: 5 }),
      record('r3', MARKUP, { percent: 2 }),
    ];

    it('takes a percent of a range of steps added together', () => {
      // MRP 3000, trade -300, markup 2% of (3000 - 300) = 54
      const result = priceLine([step(10, MRP), step(20, TRADE, 10), step(30, MARKUP, 10, 20)], records, BUYER, LINE);
      expect(result).toMatchObject({ priced: true, unitPrice: 2754n });
    });

    it('lets a percent be taken of a single discount step', () => {
      // 5% of the trade discount of -300 is -15, which as a discount gives 15 back
      const result = priceLine(
        [step(10, MRP), step(20, TRADE, 10), step(30, SCHEME_DISCOUNT, 20)],
        records,
        BUYER,
        LINE,
      );
      expect(result).toMatchObject({ priced: true, unitPrice: 2715n });
    });

    it('adds up only the range a subtotal names', () => {
      const result = priceLine(
        [step(10, MRP), step(20, TRADE, 10), step(30, SCHEME_DISCOUNT, 10), subtotal(40, 20, 30), subtotal(50)],
        records,
        BUYER,
        LINE,
      );
      expect(result.steps.map((entry) => entry.value)).toEqual([3000n, -300n, -150n, -450n, 2550n]);
      expect(result).toMatchObject({ priced: true, unitPrice: 2550n });
    });

    it('leaves subtotals out of a range so nothing is counted twice', () => {
      const result = priceLine(
        [step(10, MRP), step(20, TRADE, 10), subtotal(30), step(40, MARKUP, 10, 30)],
        records,
        BUYER,
        LINE,
      );
      expect(result).toMatchObject({ priced: true, unitPrice: 2754n });
    });
  });

  describe('several price steps', () => {
    const agreed = (amount: bigint) => record('p1', PRICE, { offeringVariantId: 'paracetamol', amount });

    it('uses a later price in place of an earlier one', () => {
      const result = priceLine([step(10, MRP), step(20, PRICE)], [agreed(2200n)], BUYER, LINE);
      expect(result).toMatchObject({ priced: true, unitPrice: 2200n });
      expect(result.steps.map((entry) => [entry.name, entry.isReplaced])).toEqual([
        ['MRP', true],
        ['Price', false],
      ]);
    });

    it('keeps the earlier price when the later one finds nothing', () => {
      const result = priceLine([step(10, MRP), step(20, PRICE)], [], BUYER, LINE);
      expect(result).toMatchObject({ priced: true, unitPrice: 3000n });
      expect(result.steps).toHaveLength(1);
    });

    it('keeps the earlier price when the later one is zero', () => {
      const result = priceLine([step(10, MRP), step(20, PRICE)], [agreed(0n)], BUYER, LINE);
      expect(result).toMatchObject({ priced: true, unitPrice: 3000n });
    });

    it('takes a percent of the subtotal after the prices from the price that stands', () => {
      const result = priceLine(
        [step(10, MRP), step(20, PRICE), subtotal(30), step(40, TRADE, 30)],
        [agreed(2000n), record('r1', TRADE, { percent: 10 })],
        BUYER,
        LINE,
      );
      expect(result).toMatchObject({ priced: true, unitPrice: 1800n });
    });

    it('counts a replaced price as nothing for a percent taken of it', () => {
      const result = priceLine(
        [step(10, MRP), step(20, PRICE), step(30, TRADE, 10)],
        [agreed(2000n), record('r1', TRADE, { percent: 10 })],
        BUYER,
        LINE,
      );
      expect(result).toMatchObject({ priced: true, unitPrice: 2000n });
    });
  });

  describe('quantity scales', () => {
    const SCALED_PRICE = element('Scaled price', { scaleBasis: PriceScaleBasisValues.QUANTITY });
    const SCALED_TRADE = element('Scaled discount', {
      kind: PriceElementKindValues.DISCOUNT,
      calculation: PriceCalculationValues.PERCENT,
      scaleBasis: PriceScaleBasisValues.QUANTITY,
    });
    const scaled = record('r1', SCALED_PRICE, {
      amount: 10000n,
      scales: [
        { level: '50.000', amount: 9000n, percent: null },
        { level: '10.000', amount: 9500n, percent: null },
      ],
    });
    const priceAt = (quantity: string) => priceLine([step(10, SCALED_PRICE)], [scaled], BUYER, { ...LINE, quantity });

    it("uses the record's own value below the first scale", () => {
      const result = priceAt('9');
      expect(result).toMatchObject({ priced: true, unitPrice: 10000n });
      expect(result.steps[0].appliedScaleLevel).toBeNull();
    });

    it('uses a scale from exactly its quantity', () => {
      const result = priceAt('10');
      expect(result).toMatchObject({ priced: true, unitPrice: 9500n });
      expect(result.steps[0].appliedScaleLevel).toBe('10.000');
    });

    it('uses the highest scale the quantity reaches, for the whole quantity', () => {
      expect(priceAt('49.999')).toMatchObject({ unitPrice: 9500n });
      expect(priceAt('50')).toMatchObject({ unitPrice: 9000n });
      expect(priceAt('500')).toMatchObject({ unitPrice: 9000n });
    });

    it('scales a percent the same way', () => {
      const discount = record('r2', SCALED_TRADE, {
        percent: 5,
        scales: [{ level: '20.000', amount: null, percent: 8 }],
      });
      const at = (quantity: string) =>
        priceLine([step(10, MRP), step(20, SCALED_TRADE, 10)], [discount], BUYER, { ...LINE, quantity });
      expect(at('19')).toMatchObject({ unitPrice: 2850n });
      expect(at('20')).toMatchObject({ unitPrice: 2760n });
    });

    it('ignores scales on an element that is not scaled by quantity', () => {
      const result = priceLine([step(10, PRICE)], [{ ...scaled, priceElementId: PRICE.id }], BUYER, {
        ...LINE,
        quantity: '100',
      });
      expect(result).toMatchObject({ unitPrice: 10000n });
    });
  });

  describe('scale types', () => {
    const SCALED = element('Scaled price', { scaleBasis: PriceScaleBasisValues.QUANTITY });
    const rows = [
      { level: '10.000', amount: 2000n, percent: null },
      { level: '20.000', amount: 1900n, percent: null },
    ];

    it('reads a to-scale as up to each quantity, with the record itself above the last', () => {
      const upTo = record('r1', SCALED, { amount: 1800n, scaleType: PriceScaleTypeValues.TO, scales: rows });
      const at = (quantity: string) => priceLine([step(10, SCALED)], [upTo], BUYER, { ...LINE, quantity });
      expect(at('10')).toMatchObject({ unitPrice: 2000n });
      expect(at('11')).toMatchObject({ unitPrice: 1900n });
      expect(at('20')).toMatchObject({ unitPrice: 1900n });
      expect(at('21')).toMatchObject({ unitPrice: 1800n });
    });

    it('prices each stretch of a graduated scale at its own rate', () => {
      // 25 pieces: 10 at 20.00, 10 at 19.00, 5 at 18.00 = 480.00, which is 19.20 each
      const graduated = record('r1', SCALED, {
        amount: 1800n,
        scaleType: PriceScaleTypeValues.GRADUATED,
        scales: rows,
      });
      const result = priceLine([step(10, SCALED)], [graduated], BUYER, { ...LINE, quantity: '25' });
      expect(result).toMatchObject({ priced: true, netValue: 48000n, unitPrice: 1920n });
      expect(result.steps[0].appliedScaleLevel).toBeNull();
    });

    it('prices a graduated quantity inside the first stretch at that rate alone', () => {
      const graduated = record('r1', SCALED, {
        amount: 1800n,
        scaleType: PriceScaleTypeValues.GRADUATED,
        scales: rows,
      });
      const result = priceLine([step(10, SCALED)], [graduated], BUYER, { ...LINE, quantity: '4' });
      expect(result).toMatchObject({ netValue: 8000n });
      expect(result.steps[0].appliedScaleLevel).toBe('10.000');
    });

    it("follows the element's scale type over the record's", () => {
      const fixedType = element('To price', {
        scaleBasis: PriceScaleBasisValues.QUANTITY,
        scaleType: PriceScaleTypeValues.TO,
      });
      const result = priceLine(
        [step(10, fixedType)],
        [record('r1', fixedType, { amount: 1800n, scaleType: null, scales: rows })],
        BUYER,
        { ...LINE, quantity: '5' },
      );
      expect(result).toMatchObject({ unitPrice: 2000n });
    });

    it('graduates a percent over the stretches', () => {
      const scaledDiscount = element('Scaled discount', {
        kind: PriceElementKindValues.DISCOUNT,
        calculation: PriceCalculationValues.PERCENT,
        scaleBasis: PriceScaleBasisValues.QUANTITY,
      });
      // 20 units of 30.00: the first 10 at 5%, the next 10 at 10% = 7.5% of 600.00
      const discount = record('r1', scaledDiscount, {
        percent: 20,
        scaleType: PriceScaleTypeValues.GRADUATED,
        scales: [
          { level: '10.000', amount: null, percent: 5 },
          { level: '20.000', amount: null, percent: 10 },
        ],
      });
      const result = priceLine([step(10, MRP), step(20, scaledDiscount, 10)], [discount], BUYER, {
        ...LINE,
        quantity: '20',
      });
      expect(result).toMatchObject({ netValue: 55500n });
    });
  });

  describe('fixed amounts and value scales', () => {
    it('adds a fixed amount once for the line, whatever its quantity', () => {
      const packing = element('Packing', {
        kind: PriceElementKindValues.SURCHARGE,
        calculation: PriceCalculationValues.FIXED_AMOUNT,
      });
      const fixed = record('r1', packing, { amount: 5000n, uomId: null });
      const at = (quantity: string) =>
        priceLine([step(10, MRP), step(20, packing)], [fixed], BUYER, { ...LINE, quantity });
      expect(at('1')).toMatchObject({ netValue: 8000n });
      expect(at('10')).toMatchObject({ netValue: 35000n });
    });

    it('scales a percent by the value it is taken of', () => {
      const valueDiscount = element('Value discount', {
        kind: PriceElementKindValues.DISCOUNT,
        calculation: PriceCalculationValues.PERCENT,
        scaleBasis: PriceScaleBasisValues.VALUE,
        scaleType: PriceScaleTypeValues.FROM,
      });
      // 2% from 500.00 of line value, nothing below
      const discount = record('r1', valueDiscount, {
        percent: 1,
        scales: [{ level: '50000', amount: null, percent: 2 }],
      });
      const at = (quantity: string) =>
        priceLine([step(10, MRP), step(20, valueDiscount, 10)], [discount], BUYER, { ...LINE, quantity });
      expect(at('10')).toMatchObject({ netValue: 29700n });
      expect(at('20')).toMatchObject({ netValue: 58800n });
    });

    it('measures a value scale against the price so far when the step names none', () => {
      const delivery = element('Delivery', {
        kind: PriceElementKindValues.SURCHARGE,
        calculation: PriceCalculationValues.FIXED_AMOUNT,
        scaleBasis: PriceScaleBasisValues.VALUE,
        scaleType: PriceScaleTypeValues.TO,
      });
      // 40.00 up to 500.00 of line value, free above
      const fee = record('r1', delivery, {
        amount: 0n,
        uomId: null,
        scales: [{ level: '50000', amount: 4000n, percent: null }],
      });
      const at = (quantity: string) =>
        priceLine([step(10, MRP), step(20, delivery)], [fee], BUYER, { ...LINE, quantity });
      expect(at('10')).toMatchObject({ netValue: 34000n });
      expect(at('20')).toMatchObject({ netValue: 60000n });
    });
  });

  describe('step flags', () => {
    const records = [record('r1', TRADE, { percent: 10 }), record('r2', MARKUP, { percent: 5 })];

    it('never works out a manual step', () => {
      const result = priceLine([step(10, MRP), { ...step(20, TRADE, 10), isManual: true }], records, BUYER, LINE);
      expect(result).toMatchObject({ priced: true, netValue: 3000n });
      expect(result.steps).toHaveLength(1);
    });

    it('leaves the line unpriced while a required step has no value', () => {
      const result = priceLine([step(10, MRP), { ...step(20, TRADE, 10), isRequired: true }], [], BUYER, LINE);
      expect(result).toMatchObject({ priced: false, reason: 'Trade discount must have a value for this item.' });
    });

    it('shows a statistical step without adding it, and lets another step be taken of it', () => {
      const result = priceLine(
        [step(10, MRP), { ...step(20, TRADE, 10), isStatistical: true }, step(30, MARKUP, 20)],
        records,
        BUYER,
        LINE,
      );
      // The 10% discount of 300 is for information; the 5% markup of that -300 takes 15 off
      expect(result.steps.map((entry) => [entry.value, entry.isStatistical])).toEqual([
        [3000n, false],
        [-300n, true],
        [-15n, false],
      ]);
      expect(result).toMatchObject({ priced: true, netValue: 2985n });
    });

    it('does not let a statistical price stand as the price', () => {
      const result = priceLine([{ ...step(10, MRP), isStatistical: true }], [], BUYER, LINE);
      expect(result).toMatchObject({ priced: false });
    });
  });

  describe('exclusion', () => {
    const FESTIVAL = element('Festival discount', {
      kind: PriceElementKindValues.DISCOUNT,
      calculation: PriceCalculationValues.PERCENT,
    });
    const scheme = [step(10, MRP), step(20, TRADE, 10), step(30, FESTIVAL, 10), subtotal(40)];
    const records = [record('r1', TRADE, { percent: 10 }), record('r2', FESTIVAL, { percent: 15 })];

    it('gives both discounts with no exclusion rule', () => {
      expect(priceLine(scheme, records, BUYER, LINE)).toMatchObject({ netValue: 2250n });
    });

    it('keeps only the discount that is best for the buyer', () => {
      const result = priceLine(scheme, records, BUYER, LINE, [
        { procedure: 'BEST_BETWEEN_ELEMENTS', elementIds: [TRADE.id, FESTIVAL.id], secondElementIds: [] },
      ]);
      expect(result).toMatchObject({ priced: true, netValue: 2550n });
      expect(result.steps.map((entry) => [entry.name, entry.isExcluded])).toEqual([
        ['MRP', false],
        ['Trade discount', true],
        ['Festival discount', false],
        ['Net price', false],
      ]);
    });

    it('keeps the least favourable one when told to', () => {
      const result = priceLine(scheme, records, BUYER, LINE, [
        { procedure: 'LEAST_BETWEEN_ELEMENTS', elementIds: [TRADE.id, FESTIVAL.id], secondElementIds: [] },
      ]);
      expect(result).toMatchObject({ netValue: 2700n });
    });

    it('sets two groups against each other by their totals', () => {
      const result = priceLine(scheme, records, BUYER, LINE, [
        { procedure: 'BEST_BETWEEN_GROUPS', elementIds: [TRADE.id], secondElementIds: [FESTIVAL.id] },
      ]);
      expect(result).toMatchObject({ netValue: 2550n });
    });

    it('drops the second group whenever the first applies', () => {
      const result = priceLine(scheme, records, BUYER, LINE, [
        { procedure: 'EXCLUSIVE', elementIds: [TRADE.id], secondElementIds: [FESTIVAL.id] },
      ]);
      expect(result).toMatchObject({ netValue: 2700n });
    });

    it('leaves a lone discount alone', () => {
      const result = priceLine(scheme, [records[0]], BUYER, LINE, [
        { procedure: 'BEST_BETWEEN_ELEMENTS', elementIds: [TRADE.id, FESTIVAL.id], secondElementIds: [] },
      ]);
      expect(result).toMatchObject({ netValue: 2700n });
    });
  });

  describe('free keys', () => {
    it('matches a record keyed by several fields at once', () => {
      const keyed = element('Keyed discount', {
        kind: PriceElementKindValues.DISCOUNT,
        calculation: PriceCalculationValues.PERCENT,
        search: [exclusive(CUSTOMER, CATEGORY), exclusive(CATEGORY)],
      });
      const records = [
        record('general', keyed, { categoryId: 'medicines', percent: 5 }),
        record('own', keyed, { partyId: 'sheshu', categoryId: 'medicines', percent: 9 }),
      ];
      const forSheshu = priceLine([step(10, MRP), step(20, keyed, 10)], records, BUYER, LINE);
      expect(forSheshu.steps[1].recordId).toBe('own');
      const forAnother = priceLine([step(10, MRP), step(20, keyed, 10)], records, { ...BUYER, partyId: 'other' }, LINE);
      expect(forAnother.steps[1].recordId).toBe('general');
    });

    it('prefers the nearest category among records of one step', () => {
      const result = priceLine(
        [step(10, MRP), step(20, TRADE, 10)],
        [
          record('far', TRADE, { categoryId: 'medicines', percent: 5 }),
          record('near', TRADE, { categoryId: 'tablets', percent: 7 }),
        ],
        BUYER,
        LINE,
      );
      expect(result.steps[1].recordId).toBe('near');
    });

    it('applies every record found while its steps are not exclusive', () => {
      const stacked = element('Stacked discount', {
        kind: PriceElementKindValues.DISCOUNT,
        calculation: PriceCalculationValues.PERCENT,
        search: [
          { keyFields: [ITEM], isExclusive: false },
          { keyFields: [CATEGORY], isExclusive: false },
          { keyFields: [], isExclusive: true },
        ],
      });
      const records = [
        record('item', stacked, { offeringVariantId: 'paracetamol', percent: 10 }),
        record('category', stacked, { categoryId: 'tablets', percent: 5 }),
        record('all', stacked, { percent: 2 }),
      ];
      const result = priceLine([step(10, MRP), step(20, stacked, 10)], records, BUYER, LINE);
      // 10% + 5% + 2% of 3000
      expect(result.steps.slice(1).map((entry) => [entry.recordId, entry.value])).toEqual([
        ['item', -300n],
        ['category', -150n],
        ['all', -60n],
      ]);
      expect(result).toMatchObject({ priced: true, netValue: 2490n });

      const best = priceLine([step(10, MRP), step(20, stacked, 10)], records, BUYER, LINE, [
        { procedure: 'BEST_WITHIN_ELEMENT', elementIds: [stacked.id], secondElementIds: [] },
      ]);
      expect(best).toMatchObject({ netValue: 2700n });
      expect(best.steps.slice(1).map((entry) => entry.isExcluded)).toEqual([false, true, true]);

      const least = priceLine([step(10, MRP), step(20, stacked, 10)], records, BUYER, LINE, [
        { procedure: 'LEAST_WITHIN_ELEMENT', elementIds: [stacked.id], secondElementIds: [] },
      ]);
      expect(least).toMatchObject({ netValue: 2940n });
    });

    it('stops at the first exclusive step that finds a record', () => {
      const result = priceLine(
        [step(10, MRP), step(20, TRADE, 10)],
        [
          record('item', TRADE, { offeringVariantId: 'paracetamol', percent: 10 }),
          record('category', TRADE, { categoryId: 'tablets', percent: 5 }),
        ],
        BUYER,
        LINE,
      );
      expect(result.steps).toHaveLength(2);
      expect(result).toMatchObject({ netValue: 2700n });
    });
  });

  describe('tax', () => {
    const { ITEM_TAX_CLASS } = PriceKeyFieldValues;
    const rules = (included = false) =>
      element(included ? 'GST included' : 'GST', {
        kind: PriceElementKindValues.TAX,
        source: PriceElementSourceValues.TAX_RULES,
        calculation: included ? PriceCalculationValues.PERCENT_INCLUDED : PriceCalculationValues.PERCENT,
        search: [],
      });
    const GST = rules();
    const GST_INCLUDED = rules(true);
    const component = (name: string, percent: number) => ({ taxComponentId: name.toLowerCase(), name, percent });
    const sameState = { maxUnitPrice: null, components: [component('CGST', 6), component('SGST', 6)] };
    const otherState = { maxUnitPrice: null, components: [component('IGST', 12)] };
    const net = [step(10, PRICE), subtotal(20)];
    const price = record('p', PRICE, { amount: 10000n });

    it('adds every tax the tax rules charge on top of the net value, each as its own entry', () => {
      const result = priceLine([...net, step(30, GST, 20), subtotal(40)], [price], BUYER, {
        ...LINE,
        taxRates: [sameState],
      });
      expect(result).toMatchObject({ priced: true, netValue: 10000n, taxValue: 1200n, grossValue: 11200n });
      expect(result.steps.map((entry) => [entry.name, entry.value, entry.isTax, entry.taxComponentId])).toEqual([
        ['Price', 10000n, false, null],
        ['Net price', 10000n, false, null],
        ['CGST', 600n, true, 'cgst'],
        ['SGST', 600n, true, 'sgst'],
        ['Net price', 11200n, false, null],
      ]);
    });

    it('charges what the rules give for where the line ships between', () => {
      const result = priceLine([...net, step(30, GST, 20)], [price], BUYER, { ...LINE, taxRates: [otherState] });
      expect(result.steps.filter((entry) => entry.isTax).map((entry) => [entry.name, entry.value])).toEqual([
        ['IGST', 1200n],
      ]);
    });

    it('rounds each tax half up on its own', () => {
      const result = priceLine([...net, step(30, GST, 20)], [record('p', PRICE, { amount: 1030n })], BUYER, {
        ...LINE,
        taxRates: [{ maxUnitPrice: null, components: [component('CGST', 2.5), component('SGST', 2.5)] }],
      });
      // 2.5 % of 10.30 = 0.2575 → 0.26, twice
      expect(result).toMatchObject({ netValue: 1030n, taxValue: 52n, grossValue: 1082n });
    });

    it('works every tax back out of a price that already includes them', () => {
      // 112.00 including 6 % and 6 % holds 6.00 of each
      const result = priceLine(
        [step(10, PRICE), step(20, GST_INCLUDED, 10)],
        [record('p', PRICE, { amount: 11200n })],
        BUYER,
        { ...LINE, taxRates: [sameState] },
      );
      expect(result).toMatchObject({ priced: true, netValue: 10000n, taxValue: 1200n, grossValue: 11200n });
      expect(result.steps.filter((entry) => entry.isTax).map((entry) => entry.value)).toEqual([600n, 600n]);
    });

    it('takes the tax group whose price limit the price per unit before tax is within', () => {
      const taxRates = [
        { maxUnitPrice: 100000n, components: [component('IGST', 5)] },
        { maxUnitPrice: null, components: [component('IGST', 12)] },
      ];
      const steps = [...net, step(30, GST, 20)];
      const cheap = priceLine(steps, [record('p', PRICE, { amount: 100000n })], BUYER, {
        ...LINE,
        quantity: '3',
        taxRates,
      });
      expect(cheap).toMatchObject({ netValue: 300000n, taxValue: 15000n });
      const dear = priceLine(steps, [record('p', PRICE, { amount: 100100n })], BUYER, { ...LINE, taxRates });
      expect(dear).toMatchObject({ netValue: 100100n, taxValue: 12012n });
    });

    it('measures a price limit against the price before tax when the price includes it', () => {
      const taxRates = [
        { maxUnitPrice: 100000n, components: [component('IGST', 5)] },
        { maxUnitPrice: null, components: [component('IGST', 12)] },
      ];
      // 1,050.00 including 5 % is 1,000.00 before tax, within the limit
      const result = priceLine(
        [step(10, PRICE), step(20, GST_INCLUDED, 10)],
        [record('p', PRICE, { amount: 105000n })],
        BUYER,
        { ...LINE, taxRates },
      );
      expect(result).toMatchObject({ netValue: 100000n, taxValue: 5000n, grossValue: 105000n });
    });

    it('leaves a line unpriced when a required tax finds no tax group', () => {
      const required = { ...step(30, GST, 20), isRequired: true };
      const result = priceLine([...net, required], [price], BUYER, LINE);
      expect(result).toMatchObject({ priced: false, reason: 'GST must have a value for this item.' });
    });

    it('prices a line whose tax group charges nothing, with a required tax', () => {
      const required = { ...step(30, GST, 20), isRequired: true };
      const result = priceLine([...net, required], [price], BUYER, {
        ...LINE,
        taxRates: [{ maxUnitPrice: null, components: [] }],
      });
      expect(result).toMatchObject({ priced: true, netValue: 10000n, taxValue: 0n, grossValue: 10000n });
    });

    it('still reads a tax kept in price records, found by tax class', () => {
      const kept = element('Cess', {
        kind: PriceElementKindValues.TAX,
        calculation: PriceCalculationValues.PERCENT,
        search: [exclusive(ITEM_TAX_CLASS)],
      });
      const result = priceLine(
        [...net, step(30, kept, 20)],
        [price, record('c', kept, { taxClassId: 'medicines-class', percent: 1 })],
        BUYER,
        LINE,
      );
      expect(result).toMatchObject({ netValue: 10000n, taxValue: 100n, grossValue: 10100n });
    });

    it('gives the net price per unit, not the price with tax', () => {
      const result = priceLine([...net, step(30, GST, 20)], [price], BUYER, {
        ...LINE,
        quantity: '4',
        taxRates: [otherState],
      });
      expect(result).toMatchObject({ netValue: 40000n, taxValue: 4800n, grossValue: 44800n, unitPrice: 10000n });
    });
  });
});
