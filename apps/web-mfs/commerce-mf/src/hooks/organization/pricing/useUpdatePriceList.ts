import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePriceListFormData } from '@/schemas/pricing';
import { updatePriceList } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  data: UpdatePriceListFormData;
}

export function useUpdatePriceList(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updatePriceList,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceLists]);
      options?.onSuccess?.(...args);
    },
  });
}
