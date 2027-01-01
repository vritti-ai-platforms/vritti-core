import { useMutation } from '@apollo/client/react';
import { UPDATE_UOM_CONVERSION } from '../../../graphql/uom-conversions';

// Changes a unit's size on an item
export function useUpdateUomConversion() {
  return useMutation(UPDATE_UOM_CONVERSION);
}
