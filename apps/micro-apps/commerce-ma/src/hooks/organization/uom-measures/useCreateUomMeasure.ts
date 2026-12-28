import { useMutation } from '@apollo/client/react';
import { CREATE_UOM_MEASURE, UOM_MEASURES_QUERY } from '../../../graphql/uom-measures';

// Adds a measure of the organization's own
export function useCreateUomMeasure() {
  return useMutation(CREATE_UOM_MEASURE, { refetchQueries: [UOM_MEASURES_QUERY], awaitRefetchQueries: true });
}
