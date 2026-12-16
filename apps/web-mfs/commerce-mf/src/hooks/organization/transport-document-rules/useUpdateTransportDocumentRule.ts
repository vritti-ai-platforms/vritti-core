import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateTransportDocumentRulePayload } from '@/schemas/transport-document-rules';
import { updateTransportDocumentRule } from '@/services/organization/transport-document-rules.service';

// Changes a rule's document name and threshold
export function useUpdateTransportDocumentRule(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateTransportDocumentRulePayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateTransportDocumentRulePayload>({
    ...options,
    mutationFn: updateTransportDocumentRule,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.transportDocumentRules]);
      options?.onSuccess?.(...args);
    },
  });
}
