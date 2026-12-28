import { useQuery } from '@apollo/client/react';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui-native/context';
import { UOMS_QUERY } from '../../../graphql/uom';

// Reads a measure's units, or the packing units without one; skipped while the plan locks them
export function useUoms(measure: string | undefined) {
  const { available } = usePermission(ORG_UOM.view);
  return useQuery(UOMS_QUERY, {
    variables: { measure },
    skip: !available,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  });
}
