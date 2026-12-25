import { useQuery } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CatalogsTableResponse } from '@/schemas/catalogs';
import { getCatalogsTable } from '@/services/sales-org/catalogs.service';
import { SO_CATALOGS_TABLE_KEY } from './keys';

// Fetches the sales organization's catalogs table; self-gates on the view permission
export function useCatalogsTable() {
  const { available } = usePermission(SO_CATALOGS.view);
  return useQuery<CatalogsTableResponse, AxiosError>({
    queryKey: SO_CATALOGS_TABLE_KEY,
    queryFn: getCatalogsTable,
    enabled: available,
  });
}
