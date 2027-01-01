import type { ApolloCache } from '@apollo/client';
import type { UomChangeFieldsFragment } from '../../../gql/graphql';

// Takes out the organization's own units and measure that a save turned into the standard ones: they were known by their id
// and are now known by their code. The ones now standard are already updated, as the save returns them
export function forgetReplaced(cache: ApolloCache, { unit, baseUnit, measure }: UomChangeFieldsFragment): void {
  for (const saved of [unit, baseUnit]) {
    if (saved?.isStandard) cache.evict({ id: `Uom:${saved.id}` });
  }
  if (measure?.standardCode) cache.evict({ id: cache.identify({ __typename: 'UomMeasure', key: measure.id }) });
  cache.gc();
}
