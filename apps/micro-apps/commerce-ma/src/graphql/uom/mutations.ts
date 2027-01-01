import { graphql } from '../../gql';

export const CREATE_UOM = graphql(`
  mutation CreateUom($input: CreateUomInput!) {
    createUom(input: $input) {
      ...UomChangeFields
    }
  }
`);

export const UPDATE_UOM = graphql(`
  mutation UpdateUom($id: ID!, $input: UpdateUomInput!) {
    updateUom(id: $id, input: $input) {
      ...UomChangeFields
    }
  }
`);

export const ADD_STANDARD_UOM = graphql(`
  mutation AddStandardUom($unCode: String!) {
    addStandardUom(unCode: $unCode) {
      ...UomChangeFields
    }
  }
`);

export const DELETE_UOM = graphql(`
  mutation DeleteUom($id: ID!, $measure: String) {
    deleteUom(id: $id, measure: $measure) {
      ...UomChangeFields
    }
  }
`);
