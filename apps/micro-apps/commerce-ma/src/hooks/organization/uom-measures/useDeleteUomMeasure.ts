import { useMutation } from '@apollo/client/react';
import { removeRecord } from '@vritti/quantum-ui-native/apollo';
import { DELETE_UOM_MEASURE } from '../../../graphql/uom-measures';

// Deletes a measure of the organization's own
export function useDeleteUomMeasure() {
  return useMutation(DELETE_UOM_MEASURE, {
    update: removeRecord(({ id }) => ({ __typename: 'UomMeasure', key: id })),
  });
}
