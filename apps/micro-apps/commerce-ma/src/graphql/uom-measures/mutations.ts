import { graphql } from '../../gql';

export const CREATE_UOM_MEASURE = graphql(`
  mutation CreateUomMeasure($input: CreateUomMeasureInput!) {
    createUomMeasure(input: $input) {
      ...UomMeasureFields
    }
  }
`);

export const UPDATE_UOM_MEASURE = graphql(`
  mutation UpdateUomMeasure($id: ID!, $input: UomMeasureInput!) {
    updateUomMeasure(id: $id, input: $input) {
      success
      message
    }
  }
`);

export const DELETE_UOM_MEASURE = graphql(`
  mutation DeleteUomMeasure($id: ID!) {
    deleteUomMeasure(id: $id) {
      success
      message
    }
  }
`);
