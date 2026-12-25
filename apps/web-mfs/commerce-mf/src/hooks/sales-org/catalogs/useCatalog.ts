import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { CatalogData } from '@/schemas/catalogs';
import { getCatalog } from '@/services/sales-org/catalogs.service';
import { SO_CATALOG_KEY } from './keys';

// Fetches one catalog for its detail page, suspending until it arrives
export function useCatalog(id: string) {
  return useSuspenseQuery<CatalogData, AxiosError>({
    queryKey: SO_CATALOG_KEY(id),
    queryFn: () => getCatalog(id),
  });
}
