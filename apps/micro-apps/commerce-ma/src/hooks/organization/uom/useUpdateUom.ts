import type { Reference } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { UPDATE_UOM } from '../../../graphql/uom';

// Updates a unit, and its new symbol on the units sized in it
export function useUpdateUom() {
  return useMutation(UPDATE_UOM, {
    update: (cache, { data }) => {
      const unit = data?.updateUom.unit;
      if (!unit) return;
      cache.modify<{ uoms: Reference[] }>({
        fields: {
          uoms: (units, { readField }) => {
            for (const sized of units) {
              if (readField('baseUnitId', sized as Reference) !== unit.id) continue;
              cache.modify({ id: cache.identify(sized as Reference), fields: { baseSymbol: () => unit.symbol } });
            }
            return units;
          },
        },
      });
    },
  });
}
