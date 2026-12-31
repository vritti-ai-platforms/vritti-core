import { useMutation } from '@apollo/client/react';
import { DELETE_UOM } from '../../../graphql/uom';
import { UOM_REFETCH_QUERIES } from './refetchQueries';

// Removes a unit
export function useDeleteUom() {
  return useMutation(DELETE_UOM, { refetchQueries: UOM_REFETCH_QUERIES, awaitRefetchQueries: true });
}
