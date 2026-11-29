import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { DimensionTemplateSelectFields, DimensionTemplateSelectSource } from '@/schemas/dimension-templates';

const ADDITIONAL_KEYS = 'code,description,values' as const;

export type DimensionTemplateOption = SelectedOption<DimensionTemplateSelectFields, typeof ADDITIONAL_KEYS>;

export type DimensionTemplateSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  DimensionTemplateSelectFields,
  DimensionTemplateSelectSource,
  TKeys,
  typeof ADDITIONAL_KEYS,
  TClearable
>;

const DEFAULTS: SelectorDefaults<DimensionTemplateSelectFields, DimensionTemplateSelectSource, typeof ADDITIONAL_KEYS> =
  {
    fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  };

// A dimension template picker whose options carry the template's code, description and values
export function DimensionTemplateSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: DimensionTemplateSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      DimensionTemplateSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      DimensionTemplateSelectSource,
      TClearable
    >
      label="Dimension Template"
      placeholder="Select dimension template"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/dimension-templates"
    />
  );
}
