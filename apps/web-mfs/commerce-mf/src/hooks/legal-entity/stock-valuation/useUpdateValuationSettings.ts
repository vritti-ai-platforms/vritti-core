import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ValuationSettingsFormData } from '@/schemas/stock-valuation';
import { updateValuationSettings } from '@/services/legal-entity/stock-valuation.service';

export function useUpdateValuationSettings(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ValuationSettingsFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ValuationSettingsFormData>({
    ...options,
    mutationFn: updateValuationSettings,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.legalEntityValuationSettings]);
      options?.onSuccess?.(...args);
    },
  });
}
