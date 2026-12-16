import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  CreatedTransportDocumentRule,
  CreateTransportDocumentRulePayload,
} from '@/schemas/transport-document-rules';
import { createTransportDocumentRule } from '@/services/organization/transport-document-rules.service';

// Sets the document goods sent from a country or one of its regions travel with
export function useCreateTransportDocumentRule(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedTransportDocumentRule>, AxiosError, CreateTransportDocumentRulePayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedTransportDocumentRule>, AxiosError, CreateTransportDocumentRulePayload>({
    ...options,
    mutationFn: createTransportDocumentRule,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.transportDocumentRules]);
      options?.onSuccess?.(...args);
    },
  });
}
