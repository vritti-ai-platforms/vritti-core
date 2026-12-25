import { useQuery } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CatalogPriceRecordsTableResponse } from '@/schemas/catalogs';
import { getCatalogPriceRecordsTable } from '@/services/sales-org/catalogs.service';
import { SO_CATALOG_PRICE_RECORDS_TABLE_KEY } from './keys';

// Fetches a catalog's price records table; self-gates on the view permission
export function useCatalogPriceRecordsTable(catalogId: string) {
  const { available } = usePermission(SO_CATALOGS.priceRecords.view);
  return useQuery<CatalogPriceRecordsTableResponse, AxiosError>({
    queryKey: SO_CATALOG_PRICE_RECORDS_TABLE_KEY(catalogId),
    queryFn: () => getCatalogPriceRecordsTable(catalogId),
    enabled: available,
  });
}
