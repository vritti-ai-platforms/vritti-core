import {
  type ConsignedImport,
  CostCategoryValues,
  CostDistributionMethodValues,
  ImportChargeKindValues,
  ImportDeliveryTermsValues,
  ImportTariffCalculationValues,
  importRateCurrencies,
  workOutImport,
} from './index';

const at = new Date('2026-01-01');
const charge = (over: object) => ({
  id: 'duty',
  organizationId: 'org',
  countryCode: 'IN',
  code: 'duty',
  name: 'Basic duty',
  kind: ImportChargeKindValues.DUTY,
  sequence: 10,
  onCustomsValue: true,
  appliesToAllGoods: true,
  isRecoverable: false,
  minimumAmount: null,
  maximumAmount: null,
  limitCurrencyCode: null,
  isActive: true,
  createdAt: at,
  updatedAt: at,
  baseChargeIds: [] as string[],
  ...over,
});
const tariff = (over: object) => ({
  id: 't',
  organizationId: 'org',
  chargeId: 'duty',
  commodityCode: null,
  originCountryCode: null,
  calculation: ImportTariffCalculationValues.PERCENT,
  percent: '10.0000',
  amount: null,
  currencyCode: null,
  uomId: null,
  validFrom: '2026-01-01',
  validTo: null,
  createdAt: at,
  updatedAt: at,
  ...over,
});
const line = (over: object) => ({
  id: 'a',
  itemName: 'Pump',
  commodityCode: '8413',
  originCountryCode: 'DE',
  quantity: 10,
  price: 100_000n,
  currencyCode: 'USD',
  orderFreight: null,
  orderInsurance: null,
  ...over,
});
const valueRule = {
  id: 'rule',
  organizationId: 'org',
  countryCode: 'IN',
  includesFreight: true,
  includesInsurance: true,
  assumedFreightPercent: null,
  assumedInsurancePercent: null,
  createdAt: at,
  updatedAt: at,
};

const consigned = (over: Partial<ConsignedImport> = {}): ConsignedImport => ({
  countryCode: 'IN',
  currencyCode: 'INR',
  deliveryTerms: ImportDeliveryTermsValues.CIF,
  onDate: '2026-12-29',
  lines: [line({}), line({ id: 'b', itemName: 'Valve', price: 300_000n })],
  costs: [],
  rules: {
    valueRule,
    charges: [
      charge({}),
      charge({
        id: 'tax',
        code: 'tax',
        name: 'Import tax',
        sequence: 20,
        isRecoverable: true,
        baseChargeIds: ['duty'],
      }),
    ],
    tariffs: [tariff({}), tariff({ id: 't2', chargeId: 'tax', percent: '18.0000' })],
  },
  rates: { USD: { fromUnits: 1, toUnits: 80 } },
  unitQuantity: () => null,
  enteredValues: new Map(),
  ...over,
});

const freight = {
  id: 'freight',
  category: CostCategoryValues.FREIGHT,
  value: 800_000n,
  distribution: CostDistributionMethodValues.BY_VALUE,
  inCustomsValue: true,
};
const chargeOn = (worked: ReturnType<typeof workOutImport>, chargeId: string, lineId: string) =>
  worked.charges.find((share) => share.chargeId === chargeId && share.lineId === lineId)?.value;

describe('import workings', () => {
  it('charges duty on the goods and tax on goods and duty, in the consignment currency', () => {
    const worked = workOutImport(consigned());
    expect(worked.issues).toEqual([]);
    expect(worked.lines[0]).toMatchObject({ goods: 8_000_000n, freight: 0n, insurance: 0n, customsValue: 8_000_000n });
    expect(chargeOn(worked, 'duty', 'a')).toBe(800_000n);
    expect(chargeOn(worked, 'tax', 'a')).toBe(1_584_000n);
  });

  it('shares its own freight by value and counts it, leaving out a cost kept off the customs value', () => {
    const deliveryTerms = ImportDeliveryTermsValues.FOB;
    const insurance = { ...freight, id: 'insurance', category: CostCategoryValues.INSURANCE, value: 40_000n };
    const inland = { ...freight, id: 'inland', value: 4_000n, inCustomsValue: false };
    const worked = workOutImport(consigned({ deliveryTerms, costs: [freight, insurance, inland] }));
    expect(worked.lines[0]).toMatchObject({ freight: 200_000n, insurance: 10_000n, customsValue: 8_210_000n });
    expect(worked.costShares.filter((share) => share.costId === 'inland').map((share) => share.value)).toEqual([
      1_000n,
      3_000n,
    ]);
  });

  it('takes the freight the order agreed until the consignment has its own', () => {
    const deliveryTerms = ImportDeliveryTermsValues.CFR;
    const lines = [line({ orderFreight: 1_000n })];
    const fob = consigned({ deliveryTerms: ImportDeliveryTermsValues.FOB, lines });
    expect(workOutImport(fob).lines[0].freight).toBe(80_000n);
    expect(workOutImport(consigned({ deliveryTerms, lines })).lines[0].freight).toBe(0n);
  });

  it('takes the insurance the order agreed until the consignment has its own', () => {
    const lines = [line({ orderInsurance: 500n })];
    const cfr = { deliveryTerms: ImportDeliveryTermsValues.CFR, lines };
    expect(workOutImport(consigned(cfr)).lines[0].insurance).toBe(40_000n);
    const own = { ...freight, id: 'insurance', category: CostCategoryValues.INSURANCE, value: 30_000n };
    expect(workOutImport(consigned({ ...cfr, costs: [own] })).lines[0].insurance).toBe(30_000n);
    const apart = { ...own, inCustomsValue: false };
    expect(workOutImport(consigned({ ...cfr, costs: [apart] })).lines[0].insurance).toBeNull();
    expect(workOutImport(consigned({ deliveryTerms: ImportDeliveryTermsValues.CIF, lines })).lines[0].insurance).toBe(
      0n,
    );
  });

  it('is not known, saying why, while a rate, a counted cost, a tariff or the goods class is missing', () => {
    const messages = (over: Partial<ConsignedImport>) =>
      workOutImport(consigned(over)).issues.map((each) => each.message);
    expect(importRateCurrencies(consigned())).toEqual(['USD']);
    expect(messages({ rates: {} })).toEqual(['No exchange rate from USD to INR on 2026-12-29']);
    expect(messages({ deliveryTerms: ImportDeliveryTermsValues.CFR })).toEqual([
      'The insurance is not known; add it to the costs',
    ]);
    expect(messages({ lines: [line({ commodityCode: null })] })).toEqual(['Pump has no commodity code']);
    const { rules } = consigned();
    expect(messages({ rules: { ...rules, tariffs: rules.tariffs.slice(1) }, lines: [line({})] })).toEqual([
      'No Basic duty tariff for Pump (8413) on 2026-12-29',
    ]);
    const unclassified = workOutImport(consigned({ lines: [line({ originCountryCode: null })] }));
    expect(chargeOn(unclassified, 'duty', 'a')).toBeNull();
    const unruled = workOutImport(
      consigned({ rules: { valueRule: null, charges: rules.charges, tariffs: rules.tariffs } }),
    );
    expect(chargeOn(unruled, 'duty', 'a')).toBeNull();
  });

  it('charges on a customs value entered by hand and keeps the calculated one beside it', () => {
    const worked = workOutImport(consigned({ enteredValues: new Map([['a', 9_000_000n]]) }));
    expect(worked.lines[0]).toMatchObject({ calculatedValue: 8_000_000n, customsValue: 9_000_000n });
    expect(chargeOn(worked, 'duty', 'a')).toBe(900_000n);
  });

  it('charges an amount per unit in another currency, rounded once', () => {
    const { rules } = consigned();
    const perKilogram = tariff({
      calculation: ImportTariffCalculationValues.PER_QUANTITY,
      percent: null,
      amount: 1n,
      currencyCode: 'USD',
      uomId: 'kg',
    });
    const input = consigned({
      lines: [line({})],
      rules: { ...rules, tariffs: [perKilogram, rules.tariffs[1]] },
      rates: { USD: { fromUnits: 1000, toUnits: 83_255 } },
      unitQuantity: () => '10',
    });
    expect(chargeOn(workOutImport(input), 'duty', 'a')).toBe(833n);
    const uncounted = workOutImport({ ...input, unitQuantity: () => null });
    expect(chargeOn(uncounted, 'duty', 'a')).toBeNull();
    expect(uncounted.issues[0].message).toContain("can't be counted");
  });
});
