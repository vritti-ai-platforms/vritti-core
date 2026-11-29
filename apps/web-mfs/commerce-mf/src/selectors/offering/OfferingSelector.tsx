import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { OfferingSelectSource } from '@/schemas/offerings';

export type OfferingSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  OfferingSelectSource,
  TKeys,
  NoAdditionalKeys,
  TClearable
> & {
  catalogId?: string;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, OfferingSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// An offering picker with async search, one catalog's offerings when `catalogId` is given
export function OfferingSelector<TKeys extends string = never, TClearable extends boolean = false>({
  catalogId,
  fieldKeys,
  ...props
}: OfferingSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, OfferingSelectSource, TClearable>
      label="Offering"
      placeholder="Select offering"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/offerings"
      params={catalogId ? { catalogId } : {}}
    />
  );
}
