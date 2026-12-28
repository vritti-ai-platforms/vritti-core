import { graphql } from '../../gql';

export const UomMeasureFieldsFragment = graphql(`
  fragment UomMeasureFields on UomMeasure {
    key
    id
    standardCode
    name
    mainUnitSymbol
    unitsOn
    canDelete
  }
`);
