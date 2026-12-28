import { useMutation } from '@apollo/client/react';
import { DELETE_UOM_MEASURE, UOM_MEASURES_QUERY } from '../../../graphql/uom-measures';

// Deletes a measure of the organization's own
export function useDeleteUomMeasure() {
  return useMutation(DELETE_UOM_MEASURE, { refetchQueries: [UOM_MEASURES_QUERY], awaitRefetchQueries: true });
}
