import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { SiteSelectSort, SiteSelectSource } from '@/schemas/sites';

export type EnrolledSiteSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  SiteSelectSource,
  NoAdditionalKeys,
  TClearable,
  SiteSelectSort
> & {
  supplierId: string | undefined;
  isEnrolled?: boolean;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, SiteSelectSource, SiteSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A picker over the legal entity's sites by one supplier's enrollments; inert until the supplier is known
export function EnrolledSiteSelector<TKeys extends string = never, TClearable extends boolean = false>({
  supplierId,
  isEnrolled = true,
  fieldKeys,
  ...props
}: EnrolledSiteSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource, TClearable, SiteSelectSort>
      label="Site"
      placeholder={supplierId ? 'Select site' : 'Select a supplier first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!supplierId || props.disabled}
      optionsEndpoint={supplierId ? 'select-api/sites' : undefined}
      params={supplierId ? { supplierId, isEnrolled, ...(isEnrolled ? { isActive: true } : {}) } : undefined}
    />
  );
}
