import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import {
  CategoryRoleValues,
  type CategorySelectFields,
  type CategorySelectSort,
  type CategorySelectSource,
} from '@/schemas/categories';
import { formatCategoryPath } from './CategorySelector';

export type CategoryFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  CategorySelectFields,
  TKeys,
  CategorySelectSource,
  NoAdditionalKeys,
  TClearable,
  CategorySelectSort
>;

const DEFAULTS: SelectorDefaults<CategorySelectFields, NoAdditionalKeys, CategorySelectSource, CategorySelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'path' },
  rendering: { transformDescription: formatCategoryPath },
};

// A filter by active leaf category with async search
export function CategoryFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: CategoryFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      CategorySelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      CategorySelectSource,
      TClearable,
      CategorySelectSort
    >
      name="categoryId"
      label="Category"
      placeholder="Select category"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/categories"
      params={{ role: CategoryRoleValues.CATEGORY, status: 'active' }}
    />
  );
}
CategoryFilter.displayName = 'CategoryFilter';
CategoryFilter.defaultLabel = 'Category';
CategoryFilter.defaultName = 'categoryId';
