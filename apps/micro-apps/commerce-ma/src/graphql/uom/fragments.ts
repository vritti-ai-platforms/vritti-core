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

// What a change to a unit reached, which is all there is to update
export const UomChangeFieldsFragment = graphql(`
  fragment UomChangeFields on UomChange {
    unit {
      ...UomFields
    }
    baseUnit {
      ...UomFields
    }
    measure {
      ...UomMeasureFields
    }
  }
`);
