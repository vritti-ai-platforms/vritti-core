import { SelectFilter } from '@vritti/quantum-ui/Select';

interface Facet {
  id: string;
  name: string;
  values: { id: string; value: string }[];
}

// One multi-select filter per property, named `property:<id>` so the backend's 'property:*' entry resolves it — a dot
// would make the filter form read the name as a nested path
export function facetFilters(facets: Facet[]) {
  return facets.map((facet) => (
    <SelectFilter
      key={facet.id}
      name={`property:${facet.id}`}
      label={facet.name}
      multiple
      options={facet.values.map((value) => ({ label: value.value, value: value.id }))}
    />
  ));
}
