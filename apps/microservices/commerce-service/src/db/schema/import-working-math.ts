import type Decimal from '@vritti/api-sdk/decimal';
import { deliveryCostShares } from './delivery-cost-math';
import type { BilledCostCategory } from './delivery-costs';
import {
  CostCategoryValues,
  type CostDistributionMethod,
  CostDistributionMethodValues,
  DeliveryCostCalculationValues,
  type ImportDeliveryTerms,
  ImportDeliveryTermsValues,
} from './enums';
import { convertMinorAt, type ExchangeRatio, exactMinorAt } from './exchange-ratio';
import {
  customsValueOf,
  type ImportChargeShare,
  type ImportedGoods,
  type ImportRate,
  importChargeShares,
  pickImportTariff,
} from './import-charge-math';
import type { ImportCharge } from './import-charges';
import type { ImportTariff } from './import-tariffs';
import type { ImportValueRule } from './import-value-rules';

export interface ConsignedLine extends ImportedGoods {
  id: string;
  itemName: string;
  quantity: Decimal.Value;
  price: bigint;
  currencyCode: string;
  orderFreight: bigint | null;
  orderInsurance: bigint | null;
}

export interface ConsignedCost {
  id: string;
  category: BilledCostCategory;
  value: bigint;
  distribution: CostDistributionMethod;
  inCustomsValue: boolean;
}

export interface ImportRuleSet {
  valueRule: ImportValueRule | null;
  charges: (ImportCharge & { baseChargeIds: string[] })[];
  tariffs: ImportTariff[];
}

export interface ConsignedImport {
  countryCode: string;
  currencyCode: string;
  deliveryTerms: ImportDeliveryTerms;
  onDate: string;
  lines: ConsignedLine[];
  costs: ConsignedCost[];
  rules: ImportRuleSet;
  rates: Record<string, ExchangeRatio>;
  unitQuantity: (lineId: string, uomId: string) => Decimal.Value | null;
  enteredValues: ReadonlyMap<string, bigint>;
}

export interface ImportIssue {
  lineId: string | null;
  message: string;
}

export interface WorkedImportLine {
  lineId: string;
  goods: bigint | null;
  freight: bigint | null;
  insurance: bigint | null;
  calculatedValue: bigint | null;
  customsValue: bigint | null;
}

export interface ConsignmentCostShare {
  costId: string;
  lineId: string;
  value: bigint | null;
}

export interface WorkedImport {
  lines: WorkedImportLine[];
  charges: ImportChargeShare[];
  costShares: ConsignmentCostShare[];
  issues: ImportIssue[];
}

const FREIGHT_IN_PRICE: ImportDeliveryTerms[] = [
  ImportDeliveryTermsValues.CFR,
  ImportDeliveryTermsValues.CIF,
  ImportDeliveryTermsValues.CPT,
  ImportDeliveryTermsValues.CIP,
  ImportDeliveryTermsValues.DAP,
  ImportDeliveryTermsValues.DPU,
];

const INSURANCE_IN_PRICE: ImportDeliveryTerms[] = [
  ImportDeliveryTermsValues.CIF,
  ImportDeliveryTermsValues.CIP,
  ImportDeliveryTermsValues.DAP,
  ImportDeliveryTermsValues.DPU,
];

// The currencies an import needs a rate from into the currency it is worked out in
export function importRateCurrencies(consigned: Pick<ConsignedImport, 'currencyCode' | 'lines' | 'rules'>): string[] {
  const used = [
    ...consigned.lines.map((line) => line.currencyCode),
    ...consigned.rules.tariffs.map((tariff) => tariff.currencyCode),
    ...consigned.rules.charges.map((charge) => charge.limitCurrencyCode),
  ].filter((currencyCode) => currencyCode !== null);
  return [...new Set(used)].filter((currencyCode) => currencyCode !== consigned.currencyCode);
}

// Works out a consignment's costs, customs value and import charges line by line, with what is still missing for them
export function workOutImport(consigned: ConsignedImport): WorkedImport {
  const { currencyCode, lines, rules, rates } = consigned;
  const issues: ImportIssue[] = [];
  const inOwnCurrency = (amount: bigint, from: string) => {
    if (from === currencyCode) return amount;
    const rate = rates[from];
    return rate ? convertMinorAt(amount, from, currencyCode, rate) : null;
  };
  for (const missing of importRateCurrencies(consigned).filter((from) => !rates[from])) {
    issues.push({
      lineId: null,
      message: `No exchange rate from ${missing} to ${currencyCode} on ${consigned.onDate}`,
    });
  }

  const goods = lines.map((line) => inOwnCurrency(line.price, line.currencyCode));
  const costShares = consigned.costs.flatMap((cost) => shareCost(cost, lines, goods));
  const worked = lines.map((line, index) => {
    const value = { goods: goods[index], ...costsInValue(consigned, line, costShares, inOwnCurrency) };
    const calculatedValue =
      rules.valueRule === null || value.goods === null
        ? null
        : customsValueOf(rules.valueRule, { ...value, goods: value.goods });
    const entered = consigned.enteredValues.get(line.id);
    return {
      lineId: line.id,
      ...value,
      calculatedValue,
      customsValue: entered === undefined ? calculatedValue : entered,
    };
  });
  issues.push(...valueIssues(consigned, worked));

  const charged = lines.map((line, index) => {
    const { customsValue } = worked[index];
    const isClassified = line.commodityCode !== null && line.originCountryCode !== null;
    if (!isClassified) {
      issues.push({
        lineId: line.id,
        message: `${line.itemName} has no ${line.commodityCode === null ? 'commodity code' : 'country of origin'}`,
      });
    }
    const chargeRates = isClassified ? ratesOf(consigned, line, issues) : new Map<string, ImportRate>();
    return { line: { id: line.id, customsValue, rates: chargeRates }, isClassified };
  });
  const shares = importChargeShares(
    rules.charges.map((charge) => ({
      ...charge,
      minimumAmount: limitIn(charge.minimumAmount, charge.limitCurrencyCode, inOwnCurrency),
      maximumAmount: limitIn(charge.maximumAmount, charge.limitCurrencyCode, inOwnCurrency),
    })),
    charged.map(({ line }) => line),
  );
  const hasRules = rules.valueRule !== null && rules.charges.length > 0;
  const unclassified = new Set(charged.filter(({ isClassified }) => !isClassified).map(({ line }) => line.id));
  const unlimited = new Set(
    rules.charges
      .filter((charge) => charge.limitCurrencyCode !== null && inOwnCurrency(0n, charge.limitCurrencyCode) === null)
      .map((charge) => charge.id),
  );
  return {
    lines: worked,
    charges: shares.map((share) =>
      hasRules && !unclassified.has(share.lineId) && !unlimited.has(share.chargeId) ? share : { ...share, value: null },
    ),
    costShares,
    issues,
  };
}

// Shares one cost of a consignment over its lines; by value it waits for every line's value to be known
function shareCost(cost: ConsignedCost, lines: ConsignedLine[], goods: (bigint | null)[]): ConsignmentCostShare[] {
  const known = goods.every((value) => value !== null);
  const isByValue = cost.distribution === CostDistributionMethodValues.BY_VALUE;
  if (isByValue && !known) return lines.map((line) => ({ costId: cost.id, lineId: line.id, value: null }));
  return deliveryCostShares(
    {
      calculation: DeliveryCostCalculationValues.FIXED,
      wholeOrder: true,
      distribution: cost.distribution,
      amount: cost.value,
      percent: null,
      scales: [],
    },
    lines.map((line, index) => ({
      id: line.id,
      value: goods[index] ?? 0n,
      quantity: line.quantity,
      unitQuantity: null,
    })),
  ).map((share) => ({ costId: cost.id, lineId: share.lineId, value: share.value }));
}

// The freight and insurance customs may count on a line: the consignment's own, nothing where the price already holds
// it, else what the order agreed; null while none of them says
function costsInValue(
  consigned: ConsignedImport,
  line: ConsignedLine,
  costShares: ConsignmentCostShare[],
  inOwnCurrency: (amount: bigint, from: string) => bigint | null,
): { freight: bigint | null; insurance: bigint | null } {
  const sharesOf = (category: BilledCostCategory) => {
    const counted = consigned.costs.filter((cost) => cost.category === category && cost.inCustomsValue);
    if (counted.length === 0) return undefined;
    return counted.reduce<bigint | null>((total, cost) => {
      const share = costShares.find((each) => each.costId === cost.id && each.lineId === line.id);
      return total === null || !share || share.value === null ? null : total + share.value;
    }, 0n);
  };
  const countedOf = (category: BilledCostCategory, inPrice: ImportDeliveryTerms[], agreed: bigint | null) => {
    const own = sharesOf(category);
    if (own !== undefined) return own;
    if (inPrice.includes(consigned.deliveryTerms)) return 0n;
    const hasOwn = consigned.costs.some((cost) => cost.category === category);
    return hasOwn || agreed === null ? null : inOwnCurrency(agreed, line.currencyCode);
  };
  return {
    freight: countedOf(CostCategoryValues.FREIGHT, FREIGHT_IN_PRICE, line.orderFreight),
    insurance: countedOf(CostCategoryValues.INSURANCE, INSURANCE_IN_PRICE, line.orderInsurance),
  };
}

// What keeps the customs value from being worked out: the country's rules, or a cost it counts that is not known
function valueIssues(consigned: ConsignedImport, worked: WorkedImportLine[]): ImportIssue[] {
  const { valueRule, charges } = consigned.rules;
  const issues: ImportIssue[] = [];
  if (valueRule === null) {
    issues.push({ lineId: null, message: `No customs value rule for ${consigned.countryCode} in Import Rules` });
  }
  if (charges.length === 0) {
    issues.push({ lineId: null, message: `No import charges for ${consigned.countryCode} in Import Rules` });
  }
  const waiting = worked.filter((line) => line.customsValue === null && line.goods !== null);
  if (valueRule === null || waiting.length === 0) return issues;
  if (
    valueRule.includesFreight &&
    valueRule.assumedFreightPercent === null &&
    waiting.some((line) => line.freight === null)
  ) {
    issues.push({ lineId: null, message: 'The freight is not known; add it to the costs' });
  }
  if (
    valueRule.includesInsurance &&
    valueRule.assumedInsurancePercent === null &&
    waiting.some((line) => line.insurance === null)
  ) {
    issues.push({ lineId: null, message: 'The insurance is not known; add it to the costs' });
  }
  return issues;
}

// Picks each charge's tariff for a line's goods and turns it into the consignment's currency
function ratesOf(consigned: ConsignedImport, line: ConsignedLine, issues: ImportIssue[]): Map<string, ImportRate> {
  const { currencyCode, rules, rates, onDate } = consigned;
  const picked = new Map<string, ImportRate>();
  for (const charge of rules.charges) {
    const tariff = pickImportTariff(
      rules.tariffs.filter((each) => each.chargeId === charge.id),
      line,
      onDate,
    );
    if (!tariff) {
      if (charge.appliesToAllGoods) {
        issues.push({
          lineId: line.id,
          message: `No ${charge.name} tariff for ${line.itemName} (${line.commodityCode}) on ${onDate}`,
        });
      }
      continue;
    }
    const quantity = tariff.uomId === null ? null : consigned.unitQuantity(line.id, tariff.uomId);
    if (tariff.uomId !== null && quantity === null) {
      issues.push({
        lineId: line.id,
        message: `${line.itemName} can't be counted in the unit ${charge.name} is charged by`,
      });
    }
    const rate =
      tariff.currencyCode === null || tariff.currencyCode === currencyCode ? null : rates[tariff.currencyCode];
    const amount =
      tariff.amount === null || tariff.currencyCode === null
        ? null
        : tariff.currencyCode === currencyCode
          ? tariff.amount.toString()
          : rate
            ? exactMinorAt(tariff.amount.toString(), tariff.currencyCode, currencyCode, rate)
            : null;
    picked.set(charge.id, { calculation: tariff.calculation, percent: tariff.percent, amount, quantity });
  }
  return picked;
}

function limitIn(
  amount: bigint | null,
  from: string | null,
  inOwnCurrency: (amount: bigint, from: string) => bigint | null,
): bigint | null {
  return amount === null || from === null ? null : inOwnCurrency(amount, from);
}
