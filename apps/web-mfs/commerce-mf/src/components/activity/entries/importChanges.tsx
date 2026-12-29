import type { ActivityAmount, ActivityAmountChange } from '@vritti/commerce-activities';
import type { ActivityChange } from '@vritti/platform/activity';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';

// Shows an amount an activity recorded, as the locale writes it
export const RecordedAmount: React.FC<{ amount: ActivityAmount }> = ({ amount }) => {
  const fmt = useFormatters();
  return <span className="tabular-nums">{fmt.currency(amount as CurrencyValue).primary}</span>;
};

// Shows what an amount changed from and to: set, cleared, or from the old one to the new one
export const AmountChange: React.FC<{ label: string; change: ActivityAmountChange }> = ({ label, change }) => (
  <p>
    <span className="text-foreground">{label}</span>{' '}
    {change.from && change.to ? (
      <>
        <RecordedAmount amount={change.from} /> → <RecordedAmount amount={change.to} />
      </>
    ) : change.to ? (
      <>
        set to <RecordedAmount amount={change.to} />
      </>
    ) : (
      change.from && (
        <>
          cleared (was <RecordedAmount amount={change.from} />)
        </>
      )
    )}
  </p>
);

// Puts the words of a fixed list in place of the values recorded for a field
export function withLabels(
  changes: ActivityChange[],
  labels: Record<string, Record<string, string>>,
): ActivityChange[] {
  const worded = (field: string, value: ActivityChange['from']) =>
    typeof value === 'string' && labels[field] ? labels[field][value] : value;
  return changes.map(({ field, from, to }) => ({ field, from: worded(field, from), to: worded(field, to) }));
}
