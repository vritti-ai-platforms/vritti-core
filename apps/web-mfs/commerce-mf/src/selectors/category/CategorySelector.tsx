import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  type CategoryRole,
  CategoryRoleValues,
  type CategorySelectFields,
  type CategorySelectSort,
  type CategorySelectSource,
} from '@/schemas/categories';

const ADDITIONAL_KEYS = 'defaultTaxClassId' as const;

export type CategoryOption = SelectedOption<CategorySelectFields, typeof ADDITIONAL_KEYS>;

export type CategorySelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  CategorySelectFields,
  TKeys,
  CategorySelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  CategorySelectSort
> & {
  role?: CategoryRole;
  excludeIds?: string[];
};

// Renders the parent breadcrumb from an ltree path, dropping the leaf segment shown as the option label
export function formatCategoryPath(path: string): string {
  return path
    .split('.')
    .slice(0, -1)
    .map((segment) => segment.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' › ');
}

const DEFAULTS: SelectorDefaults<
  CategorySelectFields,
  typeof ADDITIONAL_KEYS,
  CategorySelectSource,
  CategorySelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'path', additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformDescription: formatCategoryPath },
};

// An active category picker — leaf categories unless `role` asks for groups; `excludeIds` leaves categories out
export function CategorySelector<TKeys extends string = never, TClearable extends boolean = false>({
  role = CategoryRoleValues.CATEGORY,
  excludeIds,
  fieldKeys,
  ...props
}: CategorySelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      CategorySelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      CategorySelectSource,
      TClearable,
      CategorySelectSort
    >
      label="Category"
      placeholder="Select category"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/categories"
      params={{ role, status: 'active', ...(excludeIds?.length ? { excludeIds: excludeIds.join(',') } : {}) }}
    />
  );
}
