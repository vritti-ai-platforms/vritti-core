import { useMutation } from '@apollo/client/react';
import { removeRecord } from '@vritti/quantum-ui-native/apollo';
import { DELETE_ITEM_LOCATION } from '../../../graphql/item-locations';

// Removes a fixed location from an item
export function useDeleteItemLocation() {
  return useMutation(DELETE_ITEM_LOCATION, {
    update: removeRecord(({ id }) => ({ __typename: 'InventoryItemLocation', id })),
  });
}
