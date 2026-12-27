import {
  type DeliveryCostRule,
  deliveryCostRateAt,
  deliveryCostReceived,
  deliveryCostShares,
} from './delivery-cost-math';
import { CostDistributionMethodValues, DeliveryCostCalculationValues } from './enums';

const lines = [
  { id: 'a', value: 60_000n, quantity: 100, unitQuantity: '25' },
  { id: 'b', value: 40_000n, quantity: 300, unitQuantity: null },
];

function rule(overrides: Partial<DeliveryCostRule>): DeliveryCostRule {
  return {
    calculation: DeliveryCostCalculationValues.FIXED,
    wholeOrder: false,
    distribution: null,
    amount: null,
    percent: null,
    scales: [],
    ...overrides,
  };
}

describe('delivery cost maths', () => {
  it('shares one amount for the whole order by value, summing exactly', () => {
    const shares = deliveryCostShares(
      rule({ wholeOrder: true, distribution: CostDistributionMethodValues.BY_VALUE, amount: 1_001n }),
      lines,
    );
    expect(shares.map((share) => share.value)).toEqual([601n, 400n]);
  });

  it('shares one amount for the whole order by quantity or equally', () => {
    const byQuantity = deliveryCostShares(
      rule({ wholeOrder: true, distribution: CostDistributionMethodValues.BY_QUANTITY, amount: 1_000n }),
      lines,
    );
    expect(byQuantity.map((share) => share.value)).toEqual([250n, 750n]);
    const equally = deliveryCostShares(
      rule({ wholeOrder: true, distribution: CostDistributionMethodValues.EQUAL, amount: 1_000n }),
      lines,
    );
    expect(equally.map((share) => share.value)).toEqual([500n, 500n]);
  });

  it('takes the whole-order amount of the break the goods value reaches', () => {
    const scaled = rule({
      wholeOrder: true,
      distribution: CostDistributionMethodValues.BY_VALUE,
      amount: 1_000n,
      scales: [{ from: '100000', rate: '500' }],
    });
    expect(deliveryCostShares(scaled, lines).reduce((total, share) => total + share.value, 0n)).toBe(500n);
    expect(deliveryCostShares(scaled, [lines[0]])[0].value).toBe(1_000n);
  });

  it('charges a fixed amount on each line', () => {
    expect(deliveryCostShares(rule({ amount: 300n }), lines).map((share) => share.value)).toEqual([300n, 300n]);
  });

  it('charges a percentage of each line, at the break its value reaches', () => {
    const percent = rule({
      calculation: DeliveryCostCalculationValues.PERCENT,
      percent: 5,
      scales: [{ from: '50000', rate: '2.5' }],
    });
    expect(deliveryCostShares(percent, lines).map((share) => share.value)).toEqual([1_500n, 2_000n]);
  });

  it('charges per quantity of its unit and nothing on a line that cannot be counted in it', () => {
    const perKg = rule({
      calculation: DeliveryCostCalculationValues.PER_QUANTITY,
      amount: 1_250n,
      scales: [{ from: '20', rate: '1000' }],
    });
    expect(deliveryCostShares(perKg, lines)).toEqual([
      { lineId: 'a', basisQuantity: '25.000', value: 25_000n },
      { lineId: 'b', basisQuantity: null, value: 0n },
    ]);
    expect(deliveryCostRateAt(perKg, 19.999).toString()).toBe('1250');
  });

  it('gives receipts their part of a share, exactly the share once the line is received in full', () => {
    const first = deliveryCostReceived(1_000n, 3, 0, 1);
    const second = deliveryCostReceived(1_000n, 3, 1, 1);
    const third = deliveryCostReceived(1_000n, 3, 2, 1);
    expect([first, second, third]).toEqual([333n, 334n, 333n]);
    expect(first + second + third).toBe(1_000n);
    expect(deliveryCostReceived(1_000n, 0, 0, 1)).toBe(0n);
  });
});
