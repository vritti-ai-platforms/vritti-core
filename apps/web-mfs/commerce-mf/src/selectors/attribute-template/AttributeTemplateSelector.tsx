import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { AttributeTemplateSelectFields, AttributeTemplateSelectSource } from '@/schemas/attribute-templates';

const ADDITIONAL_KEYS = 'code,description,values' as const;

export type AttributeTemplateOption = SelectedOption<AttributeTemplateSelectFields, typeof ADDITIONAL_KEYS>;

export type AttributeTemplateSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  AttributeTemplateSelectFields,
  AttributeTemplateSelectSource,
  TKeys,
  typeof ADDITIONAL_KEYS,
  TClearable
>;

const DEFAULTS: SelectorDefaults<AttributeTemplateSelectFields, AttributeTemplateSelectSource, typeof ADDITIONAL_KEYS> =
  {
    fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  };

// An attribute template picker whose options carry the template's code, description and values
export function AttributeTemplateSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: AttributeTemplateSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      AttributeTemplateSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      AttributeTemplateSelectSource,
      TClearable
    >
      label="Attribute Template"
      placeholder="Select attribute template"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/attribute-templates"
    />
  );
}
