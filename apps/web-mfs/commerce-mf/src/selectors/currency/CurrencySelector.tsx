import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { type NoAdditionalKeys, type NoSelectFields, Select, type SelectorProps } from '@vritti/quantum-ui/Select';
import { CURRENCIES } from './currencies';

export type CurrencySelectorProps<TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  never,
  never,
  NoAdditionalKeys,
  TClearable
> & {
  excludeCodes?: CurrencyCode[];
  includeCodes?: CurrencyCode[];
};

// A currency picker over the local ISO 4217 list, kept to `includeCodes` (e.g. a supplier's) and without `excludeCodes`
export function CurrencySelector<TClearable extends boolean = false>({
  excludeCodes,
  includeCodes,
  ...props
}: CurrencySelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, never, TClearable>
      label="Currency"
      placeholder="Select currency"
      searchable
      {...props}
      options={CURRENCIES.filter(
        (c) =>
          isCurrencyCode(c.value) &&
          (!includeCodes || includeCodes.includes(c.value)) &&
          !excludeCodes?.includes(c.value),
      )}
    />
  );
}
