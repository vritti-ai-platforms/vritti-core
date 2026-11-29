import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  OfferingVariantSelectFields,
  OfferingVariantSelectSort,
  OfferingVariantSelectSource,
} from '@/schemas/offerings';

const ADDITIONAL_KEYS = 'facets' as const;

export type OfferingVariantOption = SelectedOption<OfferingVariantSelectFields, typeof ADDITIONAL_KEYS>;

export type OfferingVariantSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  OfferingVariantSelectFields,
  TKeys,
  OfferingVariantSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  OfferingVariantSelectSort
> & {
  offeringId?: string;
  catalogId?: string;
};

// The offering name alone is shared by every sibling, so its dimension values are what tell them apart
function labelVariant(label: string, option: OfferingVariantOption): string {
  const { facets } = option.additionals;
  return facets ? `${label} · ${facets}` : label;
}

const DEFAULTS: SelectorDefaults<
  OfferingVariantSelectFields,
  typeof ADDITIONAL_KEYS,
  OfferingVariantSelectSource,
  OfferingVariantSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformLabel: labelVariant },
};

// An offering variant picker — one offering's when `offeringId` is given, every reachable one's otherwise
export function OfferingVariantSelector<TKeys extends string = never, TClearable extends boolean = false>({
  offeringId,
  catalogId,
  fieldKeys,
  ...props
}: OfferingVariantSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      OfferingVariantSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      OfferingVariantSelectSource,
      TClearable,
      OfferingVariantSelectSort
    >
      label="Variant"
      placeholder="Select variant"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/offering-variants"
      params={{ ...(offeringId ? { offeringId } : {}), ...(catalogId ? { catalogId } : {}) }}
    />
  );
}
