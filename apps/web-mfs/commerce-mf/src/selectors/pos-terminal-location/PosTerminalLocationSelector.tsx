import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PosTerminalLocationSelectSort, PosTerminalLocationSelectSource } from '@/schemas/pos-terminals';

export type PosTerminalLocationSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PosTerminalLocationSelectSource,
  NoAdditionalKeys,
  TClearable,
  PosTerminalLocationSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PosTerminalLocationSelectSource,
  PosTerminalLocationSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A picker over the session site's locations a POS terminal can sell from
export function PosTerminalLocationSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PosTerminalLocationSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PosTerminalLocationSelectSource,
      TClearable,
      PosTerminalLocationSelectSort
    >
      label="POS Location"
      placeholder="Select location"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/site/pos-terminals/locations/select"
    />
  );
}
