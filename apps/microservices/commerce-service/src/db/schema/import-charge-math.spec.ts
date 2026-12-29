import { getTableConfig, PgDialect } from '@vritti/api-sdk/drizzle-pg-core';
import { orgIsolationPolicy } from '@vritti/workspace-scope';
import { ImportTariffCalculationValues } from './enums';
import { importChargeBases } from './import-charge-bases';
import {
  customsValueOf,
  type ImportChargeRule,
  type ImportRate,
  importChargeShares,
  pickImportTariff,
} from './import-charge-math';
import { importCharges } from './import-charges';
import { importTariffs } from './import-tariffs';
import { importValueRules } from './import-value-rules';

function charge(id: string, sequence: number, overrides: Partial<ImportChargeRule> = {}): ImportChargeRule {
  return {
    id,
    sequence,
    onCustomsValue: true,
    appliesToAllGoods: true,
    minimumAmount: null,
    maximumAmount: null,
    baseChargeIds: [],
    ...overrides,
  };
}

function percent(value: string): ImportRate {
  return { calculation: ImportTariffCalculationValues.PERCENT, percent: value, amount: null, quantity: null };
}

function line(id: string, customsValue: bigint | null, rates: Record<string, ImportRate>) {
  return { id, customsValue, rates: new Map(Object.entries(rates)) };
}

function valuesOf(charges: ImportChargeRule[], lines: ReturnType<typeof line>[]) {
  return importChargeShares(charges, lines).map((share) => share.value);
}

const NONE_ASSUMED = { assumedFreightPercent: null, assumedInsurancePercent: null };

describe('customs value', () => {
  const value = { goods: 180_000n, freight: 15_400n, insurance: 1_800n };

  it('counts only the costs the country includes', () => {
    expect(customsValueOf({ includesFreight: true, includesInsurance: true, ...NONE_ASSUMED }, value)).toBe(197_200n);
    expect(customsValueOf({ includesFreight: false, includesInsurance: false, ...NONE_ASSUMED }, value)).toBe(180_000n);
  });

  it('is not known while an included cost is not known', () => {
    const noFreight = { ...value, freight: null };
    expect(customsValueOf({ includesFreight: true, includesInsurance: true, ...NONE_ASSUMED }, noFreight)).toBeNull();
    expect(customsValueOf({ includesFreight: false, includesInsurance: true, ...NONE_ASSUMED }, noFreight)).toBe(
      181_800n,
    );
  });

  it('takes the assumed percentage of the goods for a cost that is not known, and never for one that is', () => {
    const rule = {
      includesFreight: true,
      includesInsurance: true,
      assumedFreightPercent: '20.0000',
      assumedInsurancePercent: '1.1250',
    };
    expect(customsValueOf(rule, { goods: 100_000n, freight: null, insurance: null })).toBe(121_125n);
    expect(customsValueOf(rule, { goods: 100_000n, freight: 5_000n, insurance: 0n })).toBe(105_000n);
  });
});

describe('import tariff', () => {
  const tariff = (
    id: string,
    commodityCode: string | null,
    originCountryCode: string | null,
    validFrom = '2026-01-01',
    validTo: string | null = null,
  ) => ({ id, commodityCode, originCountryCode, validFrom, validTo });
  const pick = (tariffs: ReturnType<typeof tariff>[], commodityCode: string | null, originCountryCode: string | null) =>
    pickImportTariff(tariffs, { commodityCode, originCountryCode }, '2026-06-01')?.id;

  it('takes the longest matching commodity code, then the origin', () => {
    const tariffs = [
      tariff('all', null, null),
      tariff('chapter', '30', null),
      tariff('heading', '3004', null),
      tariff('heading-origin', '3004', 'IN'),
    ];
    expect(pick(tariffs, '3004.90.99', 'IN')).toBe('heading-origin');
    expect(pick(tariffs, '30049099', 'DE')).toBe('heading');
    expect(pick(tariffs, '3002', 'IN')).toBe('chapter');
    expect(pick(tariffs, null, 'IN')).toBe('all');
  });

  it('takes the latest one in force on the day', () => {
    const tariffs = [
      tariff('old', '3004', null, '2025-01-01'),
      tariff('current', '3004', null, '2026-05-01'),
      tariff('ended', '3004', null, '2026-05-15', '2026-05-31'),
      tariff('future', '3004', null, '2026-07-01'),
    ];
    expect(pick(tariffs, '3004', null)).toBe('current');
  });

  it('finds none for goods it does not list', () => {
    expect(pick([tariff('heading', '3004', null)], '8471', null)).toBeUndefined();
    expect(pick([tariff('heading', '3004', null)], null, null)).toBeUndefined();
  });
});

describe('import charges', () => {
  it('charges duty on the customs value and import tax on both', () => {
    const charges = [charge('tax', 2, { baseChargeIds: ['duty'] }), charge('duty', 1)];
    const shares = importChargeShares(charges, [line('a', 197_200n, { duty: percent('10'), tax: percent('5') })]);
    expect(shares).toEqual([
      { chargeId: 'duty', lineId: 'a', base: 197_200n, value: 19_720n },
      { chargeId: 'tax', lineId: 'a', base: 216_920n, value: 10_846n },
    ]);
  });

  it('charges a surcharge on the duty alone', () => {
    const charges = [charge('duty', 1), charge('surcharge', 2, { onCustomsValue: false, baseChargeIds: ['duty'] })];
    expect(valuesOf(charges, [line('a', 100_000n, { duty: percent('10'), surcharge: percent('10') })])).toEqual([
      10_000n,
      1_000n,
    ]);
  });

  it('is not known without a tariff, and neither is what is based on it', () => {
    const charges = [charge('duty', 1), charge('tax', 2, { baseChargeIds: ['duty'] })];
    expect(valuesOf(charges, [line('a', 100_000n, { tax: percent('5') })])).toEqual([null, null]);
  });

  it('is nothing without a tariff when it is only for listed goods', () => {
    expect(valuesOf([charge('safeguard', 1, { appliesToAllGoods: false })], [line('a', 100_000n, {})])).toEqual([0n]);
  });

  it('is not known when it is based on a charge that comes later', () => {
    const charges = [charge('tax', 1, { baseChargeIds: ['duty'] }), charge('duty', 2)];
    expect(valuesOf(charges, [line('a', 100_000n, { duty: percent('10'), tax: percent('5') })])).toEqual([
      null,
      10_000n,
    ]);
  });

  it('charges by quantity and combines it with a percentage', () => {
    const both = { percent: '10', amount: '25.5', quantity: '100' };
    const valueWith = (calculation: ImportRate['calculation'], quantity: string | null = both.quantity) =>
      valuesOf([charge('duty', 1)], [line('a', 20_000n, { duty: { ...both, calculation, quantity } })])[0];
    expect(valueWith(ImportTariffCalculationValues.PER_QUANTITY)).toBe(2_550n);
    expect(valueWith(ImportTariffCalculationValues.PERCENT_PLUS_PER_QUANTITY)).toBe(4_550n);
    expect(valueWith(ImportTariffCalculationValues.HIGHER_OF_BOTH)).toBe(2_550n);
    expect(valueWith(ImportTariffCalculationValues.LOWER_OF_BOTH)).toBe(2_000n);
    expect(valueWith(ImportTariffCalculationValues.HIGHER_OF_BOTH, null)).toBeNull();
  });

  it('holds the total of all lines within its limits', () => {
    const lines = [line('a', 60_000n, { fee: percent('1') }), line('b', 40_000n, { fee: percent('1') })];
    expect(valuesOf([charge('fee', 1, { minimumAmount: 2_000n })], lines)).toEqual([1_200n, 800n]);
    expect(valuesOf([charge('fee', 1, { maximumAmount: 501n })], lines)).toEqual([301n, 200n]);
    expect(valuesOf([charge('fee', 1, { minimumAmount: 500n, maximumAmount: 5_000n })], lines)).toEqual([600n, 400n]);
  });

  it('shares a minimum only over the lines it applies to', () => {
    const fee = charge('fee', 1, { appliesToAllGoods: false, minimumAmount: 2_000n });
    expect(valuesOf([fee], [line('a', 60_000n, { fee: percent('1') }), line('b', 40_000n, {})])).toEqual([2_000n, 0n]);
    expect(valuesOf([fee], [line('b', 40_000n, {})])).toEqual([0n]);
  });

  it('knows no line of a limited charge while one is not known', () => {
    const lines = [line('a', 60_000n, { fee: percent('1') }), line('b', null, { fee: percent('1') })];
    expect(valuesOf([charge('fee', 1, { maximumAmount: 500n })], lines)).toEqual([null, null]);
  });
});

describe('import rule tables', () => {
  it.each([
    importValueRules,
    importCharges,
    importChargeBases,
    importTariffs,
  ])('are guarded by the organization policy alone', (table) => {
    const dialect = new PgDialect();
    const expected = orgIsolationPolicy();
    const { policies } = getTableConfig(table);
    expect(policies.map((policy) => policy.name)).toEqual([expected.name]);
    expect(policies[0].using && dialect.sqlToQuery(policies[0].using).sql).toBe(
      expected.using && dialect.sqlToQuery(expected.using).sql,
    );
  });
});
