import { useMutation } from '@apollo/client/react';
import { ADD_STANDARD_UOM } from '../../../graphql/uom';
import { UOM_REFETCH_QUERIES } from './refetchQueries';

// Adds a unit of the standard list
export function useAddStandardUom() {
  return useMutation(ADD_STANDARD_UOM, { refetchQueries: UOM_REFETCH_QUERIES, awaitRefetchQueries: true });
}
