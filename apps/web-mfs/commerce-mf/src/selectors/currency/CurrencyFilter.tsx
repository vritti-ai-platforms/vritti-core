import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { type NoSelectFields, SelectFilter, type SelectorFilterProps } from '@vritti/quantum-ui/Select';
import { CURRENCIES } from './currencies';

export type CurrencyFilterProps = SelectorFilterProps<NoSelectFields, never> & {
  excludeCodes?: CurrencyCode[];
  includeCodes?: CurrencyCode[];
};

// A filter by currency over the local ISO 4217 list
export function CurrencyFilter({ excludeCodes, includeCodes, ...props }: CurrencyFilterProps) {
  const options = CURRENCIES.filter(
    (c) =>
      isCurrencyCode(c.value) && (!includeCodes || includeCodes.includes(c.value)) && !excludeCodes?.includes(c.value),
  );
  return (
    <SelectFilter<NoSelectFields, never, never>
      name="currency"
      label="Currency"
      placeholder="Select currency"
      {...props}
      options={options}
    />
  );
}
CurrencyFilter.displayName = 'CurrencyFilter';
CurrencyFilter.defaultLabel = 'Currency';
CurrencyFilter.defaultName = 'currency';
