import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { LegalEntityProfile, LegalEntityProfileCounts } from '@/schemas/legal-entity-profile';
import { getLegalEntityProfile, getLegalEntityProfileCounts } from '@/services/legal-entity/profile.service';
import { LE_PROFILE_COUNTS_KEY, LE_PROFILE_KEY } from './keys';

// Fetches the session legal entity's profile; suspends until data is available
export function useLegalEntityProfile() {
  return useSuspenseQuery<LegalEntityProfile, AxiosError>({
    queryKey: LE_PROFILE_KEY,
    queryFn: getLegalEntityProfile,
  });
}

// Fetches how many rows each profile tab lists; under the profile's key, so whatever refreshes the profile refreshes them
export function useLegalEntityProfileCounts() {
  return useQuery<LegalEntityProfileCounts, AxiosError>({
    queryKey: LE_PROFILE_COUNTS_KEY,
    queryFn: getLegalEntityProfileCounts,
  });
}
