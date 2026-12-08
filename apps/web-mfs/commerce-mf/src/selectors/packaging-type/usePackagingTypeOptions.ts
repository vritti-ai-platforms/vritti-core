import { type SelectedOption, type SelectFieldKeys, useSelect } from '@vritti/quantum-ui/Select';
import type {
  PackagingTypeSelectFields,
  PackagingTypeSelectSort,
  PackagingTypeSelectSource,
} from '@/schemas/packaging-types';

const CARD_KEYS = 'length,width,height,materials' as const;

const FIELD_KEYS: SelectFieldKeys<
  PackagingTypeSelectFields,
  typeof CARD_KEYS,
  PackagingTypeSelectSource,
  PackagingTypeSelectSort
> = { valueKey: 'id', labelKey: 'name', additionalKeys: CARD_KEYS };

export type PackagingTypeCardOption = SelectedOption<PackagingTypeSelectFields, typeof CARD_KEYS>;

export interface PackagingTypeOptions {
  options: PackagingTypeCardOption[];
  loading: boolean;
}

// useSelect leaves additionals untyped; an option carries the card fields once the endpoint returns the keys asked for
function hasCardFields(additionals: object | undefined): additionals is PackagingTypeSelectFields {
  return (
    additionals !== undefined &&
    'length' in additionals &&
    'width' in additionals &&
    'height' in additionals &&
    'materials' in additionals
  );
}

// The active packaging types with their size and packaging materials, for pickers drawn as cards rather than a dropdown
export function usePackagingTypeOptions(): PackagingTypeOptions {
  const select = useSelect({ optionsEndpoint: 'commerce-api/select-api/packaging-types', fieldKeys: FIELD_KEYS });

  const options = select.options.flatMap(({ additionals, ...option }) =>
    hasCardFields(additionals) ? [{ ...option, additionals }] : [],
  );

  return { options, loading: select.loading };
}
