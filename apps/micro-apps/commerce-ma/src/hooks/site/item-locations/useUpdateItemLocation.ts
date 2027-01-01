import { useMutation } from '@apollo/client/react';
import { UPDATE_ITEM_LOCATION } from '../../../graphql/item-locations';

// Blocks or unblocks an item at a location
export function useUpdateItemLocation() {
  return useMutation(UPDATE_ITEM_LOCATION);
}
