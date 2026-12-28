import { type NoSelectFields, Select, type SelectorProps } from '@vritti/quantum-ui/Select';

export type UomMeasureSelectorProps<TClearable extends boolean = false> = Omit<
  SelectorProps<NoSelectFields, never, never, never, TClearable, never>,
  'fieldKeys'
>;

// Picks what a number measures: a measure of the standard list by its code, or the organization's own by its id
export function UomMeasureSelector<TClearable extends boolean = false>(props: UomMeasureSelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, never, TClearable, never>
      label="Measure"
      placeholder="Select measure"
      searchable
      {...props}
      optionsEndpoint="commerce-api/select-api/uom-measures"
    />
  );
}
