import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import type React from 'react';

interface CostAmountFieldProps {
  label: string;
  value: CurrencyValue | null;
  exchangeRate?: number | null;
}

// An amount of the order's costs, or that it is not known yet
export const CostAmountField: React.FC<CostAmountFieldProps> = ({ label, value, exchangeRate }) =>
  value === null ? (
    <DetailField label={label} type="string" value={<span className="text-muted-foreground">Not known yet</span>} />
  ) : (
    <DetailField label={label} type="currency" value={value} exchangeRate={exchangeRate} />
  );
