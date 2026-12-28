import { useMutation } from '@apollo/client/react';
import { UPDATE_UOM } from '../../../graphql/uom';
import { UOM_REFETCH_QUERIES } from './refetchQueries';

// Updates a unit
export function useUpdateUom() {
  return useMutation(UPDATE_UOM, { refetchQueries: UOM_REFETCH_QUERIES, awaitRefetchQueries: true });
}
