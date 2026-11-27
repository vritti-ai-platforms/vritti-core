import { Select, type SelectedOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { DimensionTemplateSelectFields } from '@/schemas/dimension-templates';

const ADDITIONAL_KEYS = 'code,description,values' as const;

// A dimension template picker's option: the template's code, description and values
export type DimensionTemplateOption = SelectedOption<DimensionTemplateSelectFields, typeof ADDITIONAL_KEYS>;

export type DimensionTemplateSelectorProps = DistributiveOmit<
  SelectProps<DimensionTemplateSelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'fieldKeys' | 'options'
>;

const FIELD_KEYS = {
  valueKey: 'id',
  labelKey: 'name',
  descriptionKey: 'code',
  additionalKeys: ADDITIONAL_KEYS,
} as const;

export const DimensionTemplateSelector = forwardRef<HTMLButtonElement, DimensionTemplateSelectorProps>((props, ref) => (
  <Select<DimensionTemplateSelectFields, typeof ADDITIONAL_KEYS>
    ref={ref}
    label="Dimension Template"
    placeholder="Select dimension template"
    searchable
    optionsEndpoint="commerce-api/select-api/dimension-templates"
    fieldKeys={FIELD_KEYS}
    {...props}
  />
));
DimensionTemplateSelector.displayName = 'DimensionTemplateSelector';
