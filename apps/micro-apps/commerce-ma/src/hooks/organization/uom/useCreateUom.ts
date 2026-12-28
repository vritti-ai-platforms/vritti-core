import { useMutation } from '@apollo/client/react';
import { CREATE_UOM } from '../../../graphql/uom';
import { UOM_REFETCH_QUERIES } from './refetchQueries';

// Adds a unit of the organization's own
export function useCreateUom() {
  return useMutation(CREATE_UOM, { refetchQueries: UOM_REFETCH_QUERIES, awaitRefetchQueries: true });
}
