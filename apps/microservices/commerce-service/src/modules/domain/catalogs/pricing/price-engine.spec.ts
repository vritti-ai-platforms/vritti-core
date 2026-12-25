import {
  PriceCalculationValues,
  PriceElementKindValues,
  PriceElementSourceValues,
  PriceSearchWhatValues,
  PriceSearchWhoValues,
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

const SEARCH = [
  { who: PriceSearchWhoValues.CUSTOMER, what: PriceSearchWhatValues.ITEM },
  { who: PriceSearchWhoValues.SITE, what: PriceSearchWhatValues.ITEM },
  { who: PriceSearchWhoValues.PRICE_LIST, what: PriceSearchWhatValues.ITEM },
  { who: PriceSearchWhoValues.EVERYONE, what: PriceSearchWhatValues.ITEM },
  { who: PriceSearchWhoValues.EVERYONE, what: PriceSearchWhatValues.CATEGORY },
  { who: PriceSearchWhoValues.EVERYONE, what: PriceSearchWhatValues.EVERYTHING },
];

const element = (id: string, overrides: Partial<EngineElement>): EngineElement => ({
  id,
  name: id,
  kind: PriceElementKindValues.PRICE,
  source: PriceElementSourceValues.RECORD,
  calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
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

const step = (stepNumber: number, of: EngineElement, fromStepNumber: number | null = null): EngineStep => ({
  stepNumber,
  kind: PricingSchemeStepKindValues.ELEMENT,
  element: of,
  label: null,
  fromStepNumber,
});
const subtotal = (stepNumber: number): EngineStep => ({
  stepNumber,
  kind: PricingSchemeStepKindValues.SUBTOTAL,
  element: null,
  label: 'Net price',
  fromStepNumber: null,
});

const record = (id: string, of: EngineElement, overrides: Partial<EngineRecord>): EngineRecord => ({
  id,
  priceElementId: of.id,
  partyId: null,
  siteId: null,
  priceListId: null,
  offeringVariantId: null,
  categoryId: null,
  amount: null,
  percent: null,
  ...overrides,
});

const BUYER: EngineBuyer = { partyId: 'sheshu', siteId: 'suchitra', priceListIds: ['city-outlets'] };
const LINE: EngineLine = {
  offeringVariantId: 'paracetamol',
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
});
