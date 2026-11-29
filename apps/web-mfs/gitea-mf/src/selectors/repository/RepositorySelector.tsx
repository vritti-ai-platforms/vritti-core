import { type NoAdditionalKeys, type NoSelectFields, Select, type SelectorProps } from '@vritti/quantum-ui/Select';

export type RepositorySelectorProps<TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  never,
  never,
  NoAdditionalKeys,
  TClearable
>;

// A git repository picker with async search; the server builds the options keyed by name, so it takes no field keys
export function RepositorySelector<TClearable extends boolean = false>(props: RepositorySelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, never, TClearable>
      label="Repository"
      placeholder="Select repository"
      searchable
      {...props}
      optionsEndpoint="gitea-api/select-api/repositories"
    />
  );
}
