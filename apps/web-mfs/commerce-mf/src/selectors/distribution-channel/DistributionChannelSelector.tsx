import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { DistributionChannelSelectSort, DistributionChannelSelectSource } from '@/schemas/catalogs';

export type DistributionChannelSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  DistributionChannelSelectSource,
  NoAdditionalKeys,
  TClearable,
  DistributionChannelSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  DistributionChannelSelectSource,
  DistributionChannelSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A picker of the channels the workspace's sales organization sells through
export function DistributionChannelSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: DistributionChannelSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      DistributionChannelSelectSource,
      TClearable,
      DistributionChannelSelectSort
    >
      label="Channel"
      placeholder="Select channel"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/distribution-channels"
    />
  );
}
