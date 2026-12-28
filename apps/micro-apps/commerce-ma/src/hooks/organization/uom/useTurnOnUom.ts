import { useMutation } from '@apollo/client/react';
import { TURN_ON_UOM } from '../../../graphql/uom';
import { UOM_REFETCH_QUERIES } from './refetchQueries';

// Turns a unit of the standard list on
export function useTurnOnUom() {
  return useMutation(TURN_ON_UOM, { refetchQueries: UOM_REFETCH_QUERIES, awaitRefetchQueries: true });
}
