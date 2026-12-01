import { type NoAdditionalKeys, type NoSelectFields, Select, type SelectorProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { useMemo } from 'react';
import { useSupplierSiteItemsTable } from '@/hooks/purchasing-org/suppliers';

export type SupplierSiteItemSelectorProps<TClearable extends boolean = false> = DistributiveOmit<
  SelectorProps<NoSelectFields, never, never, NoAdditionalKeys, TClearable>,
  'fieldKeys'
> & {
  supplierId: string;
  itemId: string;
};

// A picker over the sites a supplier item is set up at (single or multi-select)
export function SupplierSiteItemSelector<TClearable extends boolean = false>({
  supplierId,
  itemId,
  ...props
}: SupplierSiteItemSelectorProps<TClearable>) {
  const { data } = useSupplierSiteItemsTable(supplierId, itemId);
  const options = useMemo(
    () =>
      (data?.result ?? []).map((site) => ({
        value: site.siteId,
        label: site.siteName,
        description: site.siteCode,
      })),
    [data],
  );
  return (
    <Select<NoSelectFields, never, never, TClearable>
      label="Sites"
      placeholder="Select sites"
      searchable
      {...props}
      options={options}
    />
  );
}
