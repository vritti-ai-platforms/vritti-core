import { useQuery } from '@tanstack/react-query';
import { ORG_CATEGORIES } from '@vritti/commerce-permissions/categories';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CategoryPropertyData } from '@/schemas/categories';
import { listCategoryProperties } from '@/services/organization/categories.service';
import { CATEGORY_PROPERTIES_KEY } from './keys';

// Fetches the properties a category's offerings get; self-gates on the view permission
export function useCategoryProperties(categoryId: string) {
  const { available } = usePermission(ORG_CATEGORIES.properties.view);
  return useQuery<CategoryPropertyData[], AxiosError>({
    queryKey: CATEGORY_PROPERTIES_KEY(categoryId),
    queryFn: () => listCategoryProperties(categoryId),
    enabled: available,
  });
}
