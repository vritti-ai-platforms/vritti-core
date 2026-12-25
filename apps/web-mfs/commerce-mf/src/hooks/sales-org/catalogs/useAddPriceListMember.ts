import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CatalogCreated, PriceListMemberPayload } from '@/schemas/catalogs';
import { addPriceListMember } from '@/services/sales-org/catalogs.service';

type Vars = { catalogId: string; data: PriceListMemberPayload };

export function useAddPriceListMember(
  options?: Omit<UseMutationOptions<CatalogCreated, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CatalogCreated, AxiosError, Vars>({
    ...options,
    mutationFn: addPriceListMember,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceListMembers]);
      options?.onSuccess?.(...args);
    },
  });
}
