import Decimal from '@vritti/api-sdk/decimal';
import { allocateByWeight } from '@vritti/api-sdk/money';
import { type ImportTariffCalculation, ImportTariffCalculationValues } from './enums';
import type { ImportCharge } from './import-charges';
import type { ImportTariff } from './import-tariffs';
import type { ImportValueRule } from './import-value-rules';

export interface ImportedGoodsValue {
  goods: bigint;
  freight: bigint | null;
  insurance: bigint | null;
}

export interface ImportedGoods {
  commodityCode: string | null;
  originCountryCode: string | null;
}

export interface ImportRate {
  calculation: ImportTariffCalculation;
  percent: Decimal.Value | null;
  amount: Decimal.Value | null;
  quantity: Decimal.Value | null;
}

export interface ImportChargeRule
  extends Pick<
    ImportCharge,
    'id' | 'sequence' | 'onCustomsValue' | 'appliesToAllGoods' | 'minimumAmount' | 'maximumAmount'
  > {
  baseChargeIds: string[];
}

export interface ImportLine {
  id: string;
  customsValue: bigint | null;
  rates: ReadonlyMap<string, ImportRate>;
}

export interface ImportChargeShare {
  chargeId: string;
  lineId: string;
  base: bigint | null;
  value: bigint | null;
}

type TariffMatch = Pick<ImportTariff, 'commodityCode' | 'originCountryCode' | 'validFrom' | 'validTo'>;

// Works out the value customs charges on; a cost the country counts in it that is not known is taken as the country's
// assumed percentage of the goods, and leaves the value unknown where the country assumes none
export function customsValueOf(
  rule: Pick<
    ImportValueRule,
    'includesFreight' | 'includesInsurance' | 'assumedFreightPercent' | 'assumedInsurancePercent'
  >,
  value: ImportedGoodsValue,
): bigint | null {
  const counted = (cost: bigint | null, assumedPercent: string | null) =>
    cost !== null || assumedPercent === null
      ? cost
      : wholeMinor(new Decimal(value.goods.toString()).times(assumedPercent).dividedBy(100));
  const freight = rule.includesFreight ? counted(value.freight, rule.assumedFreightPercent) : 0n;
  const insurance = rule.includesInsurance ? counted(value.insurance, rule.assumedInsurancePercent) : 0n;
  return freight === null || insurance === null ? null : value.goods + freight + insurance;
}

// Picks a charge's tariff in force on a day: the longest matching commodity code, then the origin's own, then the latest
export function pickImportTariff<TTariff extends TariffMatch>(
  tariffs: TTariff[],
  goods: ImportedGoods,
  onDate: string,
): TTariff | undefined {
  const commodityCode = goods.commodityCode?.replace(/[\s.]/g, '');
  const [picked] = tariffs
    .filter(
      (tariff) =>
        tariff.validFrom <= onDate &&
        (tariff.validTo === null || tariff.validTo >= onDate) &&
        (tariff.commodityCode === null || commodityCode?.startsWith(tariff.commodityCode)) &&
        (tariff.originCountryCode === null || tariff.originCountryCode === goods.originCountryCode),
    )
    .sort(
      (a, b) =>
        (b.commodityCode?.length ?? 0) - (a.commodityCode?.length ?? 0) ||
        Number(b.originCountryCode !== null) - Number(a.originCountryCode !== null) ||
        b.validFrom.localeCompare(a.validFrom),
    );
  return picked;
}

// Works out every import charge on every line in sequence, each on the customs value and the charges it is based on
export function importChargeShares(charges: ImportChargeRule[], lines: ImportLine[]): ImportChargeShare[] {
  const shares: ImportChargeShare[] = [];
  const chargedOn = (chargeId: string, lineId: string) =>
    shares.find((share) => share.chargeId === chargeId && share.lineId === lineId)?.value ?? null;
  for (const charge of [...charges].sort((a, b) => a.sequence - b.sequence)) {
    const charged = lines.map((line) => {
      const base = sumKnown([
        charge.onCustomsValue ? line.customsValue : 0n,
        ...charge.baseChargeIds.map((baseChargeId) => chargedOn(baseChargeId, line.id)),
      ]);
      const rate = line.rates.get(charge.id);
      if (rate) return { line, base, value: rateValue(rate, base), applies: true };
      return { line, base, value: charge.appliesToAllGoods ? null : 0n, applies: charge.appliesToAllGoods };
    });
    const limited = withinLimits(charge, charged);
    shares.push(
      ...charged.map(({ line, base }, index) => ({
        chargeId: charge.id,
        lineId: line.id,
        base,
        value: limited[index],
      })),
    );
  }
  return shares;
}

// Works out what a rate comes to on a line, or null while its base or its quantity is not known
function rateValue(rate: ImportRate, base: bigint | null): bigint | null {
  const byPercent =
    rate.percent === null || base === null ? null : new Decimal(base.toString()).times(rate.percent).dividedBy(100);
  const byQuantity =
    rate.amount === null || rate.quantity === null ? null : new Decimal(rate.amount).times(rate.quantity);
  if (rate.calculation === ImportTariffCalculationValues.PERCENT) return wholeMinor(byPercent);
  if (rate.calculation === ImportTariffCalculationValues.PER_QUANTITY) return wholeMinor(byQuantity);
  if (byPercent === null || byQuantity === null) return null;
  switch (rate.calculation) {
    case ImportTariffCalculationValues.PERCENT_PLUS_PER_QUANTITY:
      return wholeMinor(byPercent.plus(byQuantity));
    case ImportTariffCalculationValues.HIGHER_OF_BOTH:
      return wholeMinor(Decimal.max(byPercent, byQuantity));
    case ImportTariffCalculationValues.LOWER_OF_BOTH:
      return wholeMinor(Decimal.min(byPercent, byQuantity));
  }
}

// Holds a charge's total within its limits and shares the limited total over the lines it applies to
function withinLimits(
  charge: Pick<ImportChargeRule, 'minimumAmount' | 'maximumAmount'>,
  charged: { base: bigint | null; value: bigint | null; applies: boolean }[],
): (bigint | null)[] {
  const values = charged.map(({ value }) => value);
  if (charge.minimumAmount === null && charge.maximumAmount === null) return values;
  if (!charged.some(({ applies }) => applies)) return values;
  const total = sumKnown(values);
  if (total === null) return charged.map(({ applies }) => (applies ? null : 0n));
  const raised = charge.minimumAmount !== null && total < charge.minimumAmount ? charge.minimumAmount : total;
  const limited = charge.maximumAmount !== null && raised > charge.maximumAmount ? charge.maximumAmount : raised;
  if (limited === total) return values;
  const weights = total > 0n ? values : charged.map(({ base, applies }) => (applies ? base : 0n));
  const usable = weights.some((weight) => weight !== null && weight > 0n)
    ? weights
    : charged.map(({ applies }) => (applies ? 1n : 0n));
  return allocateByWeight(
    limited,
    usable.map((weight) => new Decimal((weight ?? 0n).toString()).toNumber()),
  );
}

// Adds amounts up, or null when any of them is not known
function sumKnown(amounts: (bigint | null)[]): bigint | null {
  return amounts.reduce<bigint | null>(
    (total, amount) => (total === null || amount === null ? null : total + amount),
    0n,
  );
}

// Rounds an amount half up to whole minor units, keeping one that is not known unknown
function wholeMinor(amount: Decimal | null): bigint | null {
  return amount === null ? null : BigInt(amount.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}
