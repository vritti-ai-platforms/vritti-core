import {
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { LE_ENTITY_DETAILS } from '@vritti/commerce-permissions/entity-details';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  AddIdentifierPayload,
  PartyIdentifierRow,
  PartyIdentifiersTableResponse,
} from '@/schemas/party-identifiers';
import {
  addLegalEntityIdentifier,
  getLegalEntityIdentifiers,
  removeLegalEntityIdentifier,
} from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_IDENTIFIERS_TABLE_KEY } from './keys';

// Fetches the legal entity's identifiers; self-gates on the identifiers view permission
export function useLegalEntityIdentifiers(
  options?: Omit<UseQueryOptions<PartyIdentifiersTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_ENTITY_DETAILS.identifiers.view);
  return useQuery<PartyIdentifiersTableResponse, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_IDENTIFIERS_TABLE_KEY,
    queryFn: getLegalEntityIdentifiers,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useAddLegalEntityIdentifier(
  options?: Omit<UseMutationOptions<PartyIdentifierRow, AxiosError, AddIdentifierPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyIdentifierRow, AxiosError, AddIdentifierPayload>({
    ...options,
    mutationFn: addLegalEntityIdentifier,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyIdentifiers]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useRemoveLegalEntityIdentifier(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: removeLegalEntityIdentifier,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyIdentifiers]);
      options?.onSuccess?.(...args);
    },
  });
}
