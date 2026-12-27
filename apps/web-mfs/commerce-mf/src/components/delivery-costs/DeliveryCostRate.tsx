import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import {
  DELIVERY_COST_DISTRIBUTION_LABELS,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostRule,
  isPerUnitDeliveryCost,
} from '@/schemas/delivery-costs';

interface DeliveryCostRateProps {
  rule: DeliveryCostRule;
}

// What a cost per unit counts, where it is not the quantity ordered
const PER_UNIT_OF: Partial<Record<DeliveryCostCalculation, string>> = {
  PER_GROSS_WEIGHT: ' of gross weight',
  PER_NET_WEIGHT: ' of net weight',
  PER_VOLUME: ' of volume',
};

// How a delivery cost is charged, in a line: "₹500 for the whole order · By Value", "₹12.50 per kg", "2.5% of goods"
export const DeliveryCostRate: React.FC<DeliveryCostRateProps> = ({ rule }) => {
  const fmt = useFormatters();
  if (rule.calculation === DeliveryCostCalculationValues.PERCENT) {
    return <span className="font-mono">{fmt.number(rule.percent).primary}% of goods</span>;
  }
  const amount = <span className="font-mono">{fmt.currency(rule.amount).primary}</span>;
  if (isPerUnitDeliveryCost(rule.calculation)) {
    return (
      <span>
        {amount} per {rule.uomSymbol}
        {PER_UNIT_OF[rule.calculation]}
      </span>
    );
  }
  if (!rule.wholeOrder) return <span>{amount} on each line</span>;
  return (
    <span className="flex flex-col">
      <span>{amount} for the whole order</span>
      {rule.distribution && (
        <span className="text-xs text-muted-foreground">
          Shared {DELIVERY_COST_DISTRIBUTION_LABELS[rule.distribution].toLowerCase()}
        </span>
      )}
    </span>
  );
};
