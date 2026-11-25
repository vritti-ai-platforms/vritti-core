import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { removeCatalogCurrency } from '@/services/legal-entity/catalogs.service';

type Variables = { catalogId: string; currencyCode: CurrencyCode };

export function useRemoveCatalogCurrency(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Variables>({
    ...options,
    mutationFn: removeCatalogCurrency,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogCurrencies]);
      options?.onSuccess?.(...args);
    },
  });
}
