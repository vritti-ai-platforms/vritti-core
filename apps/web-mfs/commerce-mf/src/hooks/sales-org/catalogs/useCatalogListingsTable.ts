import { useQuery } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CatalogListingsTableResponse } from '@/schemas/catalogs';
import { getCatalogListingsTable } from '@/services/sales-org/catalogs.service';
import { SO_CATALOG_LISTINGS_TABLE_KEY } from './keys';

// Fetches a catalog's listings table; self-gates on the view permission
export function useCatalogListingsTable(catalogId: string) {
  const { available } = usePermission(SO_CATALOGS.listings.view);
  return useQuery<CatalogListingsTableResponse, AxiosError>({
    queryKey: SO_CATALOG_LISTINGS_TABLE_KEY(catalogId),
    queryFn: () => getCatalogListingsTable(catalogId),
    enabled: available,
  });
}
