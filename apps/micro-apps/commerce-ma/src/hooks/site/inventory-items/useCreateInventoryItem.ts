import { useMutation } from '@apollo/client/react';
import { addToFeed } from '@vritti/quantum-ui-native/apollo';
import { CREATE_INVENTORY_ITEM } from '../../../graphql/inventory-items';

// Adds an inventory item
export function useCreateInventoryItem() {
  return useMutation(CREATE_INVENTORY_ITEM, {
    update: addToFeed({ field: 'inventoryItems', record: (data) => data.createInventoryItem }),
  });
}
