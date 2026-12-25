import { type UseSuspenseQueryOptions, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { PropertyData } from '@/schemas/properties';
import { getProperty } from '@/services/organization/properties.service';
import { PROPERTY_KEY } from './keys';

// Fetches a property with its values, suspending until it loads
export function useProperty(
  id: string,
  options?: Omit<UseSuspenseQueryOptions<PropertyData, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  return useSuspenseQuery<PropertyData, AxiosError>({
    queryKey: PROPERTY_KEY(id),
    queryFn: () => getProperty(id),
    ...options,
  });
}
