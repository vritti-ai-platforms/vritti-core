import { useMutation } from '@apollo/client/react';
import { removeRecord } from '@vritti/quantum-ui-native/apollo';
import { DELETE_UOM_CONVERSION } from '../../../graphql/uom-conversions';

// Removes a unit from an item
export function useDeleteUomConversion() {
  return useMutation(DELETE_UOM_CONVERSION, {
    update: removeRecord(({ id }) => ({ __typename: 'InventoryItemUomConversion', id })),
  });
}
