import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { Select, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import { CURRENCIES } from './currencies';

export type CurrencySelectorProps = DistributiveOmit<SelectProps, 'optionsEndpoint'> & {
  excludeCodes?: CurrencyCode[];
  // Offers only these currencies, e.g. the ones a supplier trades in
  includeCodes?: CurrencyCode[];
};

// Pre-configured Select for currency selection with local searchable options
export const CurrencySelector = forwardRef<HTMLButtonElement, CurrencySelectorProps>(
  ({ excludeCodes, includeCodes, ...props }, ref) => (
    <Select
      ref={ref}
      label="Currency"
      placeholder="Select currency"
      searchable
      options={CURRENCIES.filter(
        (c) =>
          isCurrencyCode(c.value) &&
          (!includeCodes || includeCodes.includes(c.value)) &&
          !excludeCodes?.includes(c.value),
      )}
      {...props}
    />
  ),
);
CurrencySelector.displayName = 'CurrencySelector';
