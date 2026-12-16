import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deleteTransportDocumentRule } from '@/services/organization/transport-document-rules.service';

// Removes a rule; a region falls back to its country's rule, a country to none
export function useDeleteTransportDocumentRule(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteTransportDocumentRule,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.transportDocumentRules]);
      options?.onSuccess?.(...args);
    },
  });
}
