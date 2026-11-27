import { Select, type SelectedOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { AttributeTemplateSelectFields } from '@/schemas/attribute-templates';

const ADDITIONAL_KEYS = 'code,description,values' as const;

// A attribute template picker's option: the template's code, description and values
export type AttributeTemplateOption = SelectedOption<AttributeTemplateSelectFields, typeof ADDITIONAL_KEYS>;

export type AttributeTemplateSelectorProps = DistributiveOmit<
  SelectProps<AttributeTemplateSelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'fieldKeys' | 'options'
>;

const FIELD_KEYS = {
  valueKey: 'id',
  labelKey: 'name',
  descriptionKey: 'code',
  additionalKeys: ADDITIONAL_KEYS,
} as const;

export const AttributeTemplateSelector = forwardRef<HTMLButtonElement, AttributeTemplateSelectorProps>((props, ref) => (
  <Select<AttributeTemplateSelectFields, typeof ADDITIONAL_KEYS>
    ref={ref}
    label="Attribute Template"
    placeholder="Select attribute template"
    searchable
    optionsEndpoint="commerce-api/select-api/attribute-templates"
    fieldKeys={FIELD_KEYS}
    {...props}
  />
));
AttributeTemplateSelector.displayName = 'AttributeTemplateSelector';
