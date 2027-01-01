import { graphql } from '../../gql';

export const CREATE_UOM_CONVERSION = graphql(`
  mutation CreateInventoryItemUomConversion($inventoryItemId: ID!, $input: CreateInventoryItemUomConversionInput!) {
    createInventoryItemUomConversion(inventoryItemId: $inventoryItemId, input: $input) {
      ...UomConversionFields
    }
  }
`);

export const UPDATE_UOM_CONVERSION = graphql(`
  mutation UpdateInventoryItemUomConversion($id: ID!, $input: UpdateInventoryItemUomConversionInput!) {
    updateInventoryItemUomConversion(id: $id, input: $input) {
      ...UomConversionFields
    }
  }
`);

export const DELETE_UOM_CONVERSION = graphql(`
  mutation DeleteInventoryItemUomConversion($id: ID!) {
    deleteInventoryItemUomConversion(id: $id) {
      success
      message
    }
  }
`);
