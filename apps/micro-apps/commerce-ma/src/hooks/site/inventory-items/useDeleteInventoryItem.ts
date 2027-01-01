import { useMutation } from '@apollo/client/react';
import { removeRecord } from '@vritti/quantum-ui-native/apollo';
import { DELETE_INVENTORY_ITEM } from '../../../graphql/inventory-items';

// Deletes an inventory item
export function useDeleteInventoryItem() {
  return useMutation(DELETE_INVENTORY_ITEM, {
    update: removeRecord(({ id }) => ({ __typename: 'InventoryItem', id })),
  });
}
