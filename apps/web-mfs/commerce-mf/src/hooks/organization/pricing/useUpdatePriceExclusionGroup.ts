import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePriceExclusionGroupFormData } from '@/schemas/pricing';
import { updatePriceExclusionGroup } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  data: UpdatePriceExclusionGroupFormData;
}

export function useUpdatePriceExclusionGroup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updatePriceExclusionGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceExclusionGroups, Tables.pricingSchemes]);
      options?.onSuccess?.(...args);
    },
  });
}
