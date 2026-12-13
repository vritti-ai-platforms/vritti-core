import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { EntityDetails, EntityDetailsCounts } from '@/schemas/entity-details';
import { getEntityDetails, getEntityDetailsCounts } from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_COUNTS_KEY, LE_ENTITY_DETAILS_KEY } from './keys';

// Fetches the session legal entity's details; suspends until data is available
export function useEntityDetails() {
  return useSuspenseQuery<EntityDetails, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_KEY,
    queryFn: getEntityDetails,
  });
}

// Fetches how many rows each Entity Details tab lists; under the details' key, so whatever refreshes the details refreshes them
export function useEntityDetailsCounts() {
  return useQuery<EntityDetailsCounts, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_COUNTS_KEY,
    queryFn: getEntityDetailsCounts,
  });
}
