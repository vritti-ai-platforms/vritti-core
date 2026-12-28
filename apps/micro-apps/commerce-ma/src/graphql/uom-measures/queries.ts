import { graphql } from '../../gql';

// The standard list's measures and the organization's own
export const UOM_MEASURES_QUERY = graphql(`
  query UomMeasures {
    uomMeasures {
      ...UomMeasureFields
    }
  }
`);
