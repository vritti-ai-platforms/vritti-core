import { Select, type SelectedOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { CategorySelectFields } from '@/schemas/categories';

const ADDITIONAL_KEYS = 'defaultTaxClassId' as const;

// A category picker's option: the tax class the category starts its items and offerings with
export type CategoryOption = SelectedOption<CategorySelectFields, typeof ADDITIONAL_KEYS>;

// fieldKeys picks the value, label and description columns; the additional keys are the selector's own
export type CategorySelectorProps = DistributiveOmit<
  SelectProps<CategorySelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'options'
>;

const DEFAULT_FIELD_KEYS = { valueKey: 'id', labelKey: 'name', descriptionKey: 'path' } as const;

// Renders the parent breadcrumb from an ltree path, dropping the leaf segment shown as the option label.
export const formatCategoryPath = (path: string): string =>
  path
    .split('.')
    .slice(0, -1)
    .map((segment) => segment.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' › ');

// Pre-configured Select for category selection — defaults to active leaf categories; override role/status via params
export const CategorySelector = forwardRef<HTMLButtonElement, CategorySelectorProps>(({ fieldKeys, ...props }, ref) => (
  <Select<CategorySelectFields, typeof ADDITIONAL_KEYS>
    ref={ref}
    label="Category"
    placeholder="Select category"
    searchable
    optionsEndpoint="commerce-api/select-api/categories"
    transformDescription={formatCategoryPath}
    {...props}
    fieldKeys={{ ...(fieldKeys ?? DEFAULT_FIELD_KEYS), additionalKeys: ADDITIONAL_KEYS }}
    params={{ role: 'CATEGORY', status: 'active', ...props.params }}
  />
));
CategorySelector.displayName = 'CategorySelector';
