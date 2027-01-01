import { gql } from '@apollo/client';
import { Select, type SelectProps } from '@vritti/quantum-ui-native/Select';
import { forwardRef } from 'react';
import type { ViewInstance } from 'react-native';

export type UomSelectorProps = Omit<SelectProps, 'optionsQuery' | 'optionsDataKey' | 'optionsEndpoint'>;

const DEFAULT_FIELD_KEYS = {
  valueKey: 'id',
  labelKey: 'name',
  additionalKeys: 'decimals',
  groupIdKey: 'measureId',
} as const;

// GraphQL options query — forwards the shared SelectOptionsInput to the server's `uomOptions` resolver,
// which reuses the existing UOM `.select()`. Entity params (measureId / kind) are
// declared as query variables and passed through by the consumer via `params={{ ... }}`.
const UOM_OPTIONS = gql`
  query UomOptions(
    $input: SelectOptionsInput
    $measureId: ID
    $kind: String
  ) {
    uomOptions(
      input: $input
      measureId: $measureId
      kind: $kind
    ) {
      options {
        value
        label
        description
        groupId
        additionals
      }
      groups {
        id
        name
      }
      hasMore
    }
  }
`;

// Pre-configured Select for unit of measure selection, grouped by measure.
export const UomSelector = forwardRef<ViewInstance, UomSelectorProps>(({ fieldKeys, ...props }, ref) => (
  <Select
    ref={ref}
    label="Unit of Measure"
    placeholder="Select unit"
    searchable
    optionsQuery={UOM_OPTIONS}
    optionsDataKey="uomOptions"
    {...props}
    fieldKeys={{ ...DEFAULT_FIELD_KEYS, ...fieldKeys }}
  />
));
UomSelector.displayName = 'UomSelector';
// Lets quantum <Form> bind this by `name` (value/onChange) like any field.
Object.assign(UomSelector, { fieldBinding: { valueProp: 'value', changeProp: 'onChange' } });
