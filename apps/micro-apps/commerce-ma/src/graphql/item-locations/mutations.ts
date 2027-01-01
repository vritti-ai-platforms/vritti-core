import { graphql } from '../../gql';

export const CREATE_ITEM_LOCATION = graphql(`
  mutation CreateInventoryItemLocation($inventoryItemId: ID!, $input: CreateInventoryItemLocationInput!) {
    createInventoryItemLocation(inventoryItemId: $inventoryItemId, input: $input) {
      ...ItemLocationFields
    }
  }
`);

export const UPDATE_ITEM_LOCATION = graphql(`
  mutation UpdateInventoryItemLocation($id: ID!, $input: UpdateInventoryItemLocationInput!) {
    updateInventoryItemLocation(id: $id, input: $input) {
      ...ItemLocationFields
    }
  }
`);

export const DELETE_ITEM_LOCATION = graphql(`
  mutation DeleteInventoryItemLocation($id: ID!) {
    deleteInventoryItemLocation(id: $id) {
      success
      message
    }
  }
`);
