import { graphql } from '../../gql';

// A measure's units, or the packing units when no measure is named
export const UOMS_QUERY = graphql(`
  query Uoms($measure: String) {
    uoms(measure: $measure) {
      ...UomFields
    }
  }
`);
