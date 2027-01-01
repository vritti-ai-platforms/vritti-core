import { useMutation } from '@apollo/client/react';
import { addToFeed } from '@vritti/quantum-ui-native/apollo';
import { CREATE_ITEM_LOCATION } from '../../../graphql/item-locations';

// Adds a fixed location to an item
export function useCreateItemLocation() {
  return useMutation(CREATE_ITEM_LOCATION, {
    update: addToFeed({
      field: 'inventoryItemLocations',
      record: (data) => data.createInventoryItemLocation,
      of: ({ inventoryItemId }) => ({ inventoryItemId }),
    }),
  });
}
