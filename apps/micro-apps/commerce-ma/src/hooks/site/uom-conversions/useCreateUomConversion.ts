import { useMutation } from '@apollo/client/react';
import { addToList } from '@vritti/quantum-ui-native/apollo';
import { CREATE_UOM_CONVERSION, INVENTORY_ITEM_UOM_CONVERSIONS_QUERY } from '../../../graphql/uom-conversions';

// Adds a unit to an item
export function useCreateUomConversion() {
  return useMutation(CREATE_UOM_CONVERSION, {
    update: addToList({
      query: INVENTORY_ITEM_UOM_CONVERSIONS_QUERY,
      variables: ({ inventoryItemId }) => ({ inventoryItemId }),
      record: (data) => data.createInventoryItemUomConversion,
    }),
  });
}
