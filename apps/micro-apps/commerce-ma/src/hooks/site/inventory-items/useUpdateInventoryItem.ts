import { useMutation } from '@apollo/client/react';
import { UPDATE_INVENTORY_ITEM } from '../../../graphql/inventory-items';

// Updates an inventory item
export function useUpdateInventoryItem() {
  return useMutation(UPDATE_INVENTORY_ITEM);
}
