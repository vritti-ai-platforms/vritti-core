import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import { CategoryRoleValues, type CategorySelectFields, type CategorySelectSource } from '@/schemas/categories';
import { formatCategoryPath } from './CategorySelector';

export type CategoryFilterProps<TKeys extends string = never> = SelectorFilterProps<
  CategorySelectFields,
  CategorySelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<CategorySelectFields, CategorySelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'path' },
  rendering: { transformDescription: formatCategoryPath },
};

// A filter by active leaf category with async search
export function CategoryFilter<TKeys extends string = never>({ fieldKeys, ...props }: CategoryFilterProps<TKeys>) {
  return (
    <SelectFilter<CategorySelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, CategorySelectSource>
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
