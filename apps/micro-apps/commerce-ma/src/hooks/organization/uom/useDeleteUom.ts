import { useMutation } from '@apollo/client/react';
import { removeRecord } from '@vritti/quantum-ui-native/apollo';
import { DELETE_UOM } from '../../../graphql/uom';

// Removes a unit: one of the standard list stays, switched off, and an own one leaves its list
export function useDeleteUom() {
  return useMutation(DELETE_UOM, {
    update: removeRecord(({ id }, { deleteUom }) =>
      deleteUom.unit === null ? { __typename: 'Uom', id, isStandard: false } : null,
    ),
  });
}
