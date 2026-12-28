import { useMutation } from '@apollo/client/react';
import { TURN_OFF_UOM } from '../../../graphql/uom';
import { UOM_REFETCH_QUERIES } from './refetchQueries';

// Turns a unit of the standard list off
export function useTurnOffUom() {
  return useMutation(TURN_OFF_UOM, { refetchQueries: UOM_REFETCH_QUERIES, awaitRefetchQueries: true });
}
