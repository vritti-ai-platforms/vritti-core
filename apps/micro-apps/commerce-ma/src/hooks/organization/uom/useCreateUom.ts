import { useMutation } from '@apollo/client/react';
import { addToList } from '@vritti/quantum-ui-native/apollo';
import type { CreateUomMutation, CreateUomMutationVariables } from '../../../gql/graphql';
import { CREATE_UOM, UOMS_QUERY } from '../../../graphql/uom';
import { forgetReplaced } from './forgetReplaced';

// Adds a unit of the organization's own. A standard main unit it brings can take over an own one
export function useCreateUom() {
  return useMutation(CREATE_UOM, {
    update: (cache, result, options) => {
      addToList({
        query: UOMS_QUERY,
        variables: ({ input }: CreateUomMutationVariables) => ({ measure: input.measure }),
        record: (data: CreateUomMutation) => data.createUom.unit,
      })(cache, result, options);
      if (result.data) forgetReplaced(cache, result.data.createUom);
    },
  });
}
