import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { SelectFilter, type SelectFilterProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import { CURRENCIES } from './currencies';

export type CurrencyFilterProps = DistributiveOmit<SelectFilterProps, 'options' | 'name'> & {
  name?: string;
  excludeCodes?: CurrencyCode[];
  includeCodes?: CurrencyCode[];
};

// Pre-configured SelectFilter for currency filtering with static local options
export const CurrencyFilter = Object.assign(
  forwardRef<HTMLButtonElement, CurrencyFilterProps>(({ excludeCodes, includeCodes, ...props }, ref) => {
    const options = CURRENCIES.filter(
      (c) =>
        isCurrencyCode(c.value) &&
        (!includeCodes || includeCodes.includes(c.value)) &&
        !excludeCodes?.includes(c.value),
    );
    return (
      <SelectFilter
        ref={ref}
        name="currency"
        label="Currency"
        placeholder="Select currency"
        options={options}
        {...props}
      />
    );
  }),
  { displayName: 'CurrencyFilter', defaultLabel: 'Currency', defaultName: 'currency' },
);
