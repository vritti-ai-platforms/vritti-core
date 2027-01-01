import { useMutation } from '@apollo/client/react';
import { ADD_STANDARD_UOM } from '../../../graphql/uom';
import { forgetReplaced } from './forgetReplaced';

// Adds a unit of the standard list; its card, the one it is sized in and its measure update from the answer
export function useAddStandardUom() {
  return useMutation(ADD_STANDARD_UOM, {
    update: (cache, { data }) => {
      if (data) forgetReplaced(cache, data.addStandardUom);
    },
  });
}
