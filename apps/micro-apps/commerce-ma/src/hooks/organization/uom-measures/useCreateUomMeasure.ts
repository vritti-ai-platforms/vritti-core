import { useMutation } from '@apollo/client/react';
import { addToList } from '@vritti/quantum-ui-native/apollo';
import { CREATE_UOM_MEASURE, UOM_MEASURES_QUERY } from '../../../graphql/uom-measures';

// Adds a measure of the organization's own
export function useCreateUomMeasure() {
  return useMutation(CREATE_UOM_MEASURE, {
    update: addToList({ query: UOM_MEASURES_QUERY, record: (data) => data.createUomMeasure }),
  });
}
