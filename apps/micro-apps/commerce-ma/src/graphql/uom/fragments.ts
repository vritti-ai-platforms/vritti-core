import { graphql } from '../../gql';

export const UomFieldsFragment = graphql(`
  fragment UomFields on Uom {
    id
    unCode
    measureId
    name
    symbol
    isStandard
    isOn
    isMain
    baseUnitId
    baseSymbol
    baseUomQty
    uomQty
    baseOffset
    decimals
    isUsed
    ownTwin {
      id
      name
      symbol
      sameSize
    }
  }
`);
