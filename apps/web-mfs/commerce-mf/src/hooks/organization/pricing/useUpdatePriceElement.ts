import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePriceElementFormData } from '@/schemas/pricing';
import { updatePriceElement } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  data: UpdatePriceElementFormData;
}

export function useUpdatePriceElement(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updatePriceElement,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceElements]);
      options?.onSuccess?.(...args);
    },
  });
}
