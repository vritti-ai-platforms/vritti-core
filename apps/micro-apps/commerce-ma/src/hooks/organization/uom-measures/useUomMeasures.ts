import { useQuery } from '@apollo/client/react';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui-native/context';
import { UOM_MEASURES_QUERY } from '../../../graphql/uom-measures';

// Reads every measure; skipped while the plan locks them
export function useUomMeasures() {
  const { available } = usePermission(ORG_UOM.measures.view);
  return useQuery(UOM_MEASURES_QUERY, {
    skip: !available,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  });
}
