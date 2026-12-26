import { Badge } from '@vritti/quantum-ui/Badge';
import {
  Select,
  type SelectedOption,
  SelectOptionRow,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  PRICE_CALCULATION_LABEL,
  PRICE_ELEMENT_KIND_LABEL,
  PRICE_ELEMENT_SOURCE_LABEL,
  type PriceElementSelectFields,
  type PriceElementSelectSort,
  type PriceElementSelectSource,
  PriceElementSourceValues,
  PriceScaleBasisValues,
} from '@/schemas/pricing';

const ADDITIONAL_KEYS = 'kind,source,calculation,scaleBasis,scaleType' as const;

export type PriceElementOption = SelectedOption<PriceElementSelectFields, typeof ADDITIONAL_KEYS>;

export type PriceElementSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  PriceElementSelectFields,
  TKeys,
  PriceElementSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  PriceElementSelectSort
>;

// How an element gets its value: where it comes from, how it is worked out, and whether its records hold scales
function describeElement(option: PriceElementOption): string {
  const { source, calculation, scaleBasis } = option.additionals;
  return [
    source === PriceElementSourceValues.RECORD
      ? `${PRICE_CALCULATION_LABEL[calculation]} from price records`
      : `From the ${PRICE_ELEMENT_SOURCE_LABEL[source]}`,
    scaleBasis === PriceScaleBasisValues.QUANTITY ? 'Quantity scales' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

const DEFAULTS: SelectorDefaults<
  PriceElementSelectFields,
  typeof ADDITIONAL_KEYS,
  PriceElementSelectSource,
  PriceElementSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  rendering: {
    renderOption: (row) => (
      <SelectOptionRow
        {...row}
        description={describeElement(row.option)}
        endAdornment={<Badge variant="outline">{PRICE_ELEMENT_KIND_LABEL[row.option.additionals.kind]}</Badge>}
      />
    ),
  },
};

// An active price element picker; each option shows the element's kind, where its value comes from, how it is worked
// out and whether it is scaled
export function PriceElementSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PriceElementSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PriceElementSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      PriceElementSelectSource,
      TClearable,
      PriceElementSelectSort
    >
      label="Price Element"
      placeholder="Select price element"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/price-elements"
    />
  );
}
