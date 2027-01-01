import { useMutation } from '@apollo/client/react';
import { UPDATE_UOM_MEASURE } from '../../../graphql/uom-measures';

// Renames a measure of the organization's own
export function useUpdateUomMeasure() {
  return useMutation(UPDATE_UOM_MEASURE);
}
