import { graphql } from '../../gql';

export const CREATE_UOM = graphql(`
  mutation CreateUom($input: CreateUomInput!) {
    createUom(input: $input) {
      ...UomFields
    }
  }
`);

export const UPDATE_UOM = graphql(`
  mutation UpdateUom($id: ID!, $input: UpdateUomInput!) {
    updateUom(id: $id, input: $input) {
      ...UomFields
    }
  }
`);

export const ADD_STANDARD_UOM = graphql(`
  mutation AddStandardUom($unCode: String!) {
    addStandardUom(unCode: $unCode) {
      success
      message
    }
  }
`);

export const DELETE_UOM = graphql(`
  mutation DeleteUom($id: ID!) {
    deleteUom(id: $id) {
      success
      message
    }
  }
`);
