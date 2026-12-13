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
  PartyCommunicationPayload,
  PartyCommunicationRow,
  PartyCommunicationsTableResponse,
  PartyCommunicationUpdatePayload,
} from '@/schemas/party-communications';
import {
  createLegalEntityCommunication,
  deleteLegalEntityCommunication,
  getLegalEntityCommunications,
  updateLegalEntityCommunication,
} from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_COMMUNICATIONS_TABLE_KEY } from './keys';

interface UpdateCommunicationVars {
  communicationId: string;
  data: PartyCommunicationUpdatePayload;
}

// Fetches the legal entity's emails and phones; self-gates on the communications view permission
export function useLegalEntityCommunicationsTable(
  options?: Omit<UseQueryOptions<PartyCommunicationsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_ENTITY_DETAILS.communications.view);
  return useQuery<PartyCommunicationsTableResponse, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_COMMUNICATIONS_TABLE_KEY,
    queryFn: getLegalEntityCommunications,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useCreateLegalEntityCommunication(
  options?: Omit<UseMutationOptions<PartyCommunicationRow, AxiosError, PartyCommunicationPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyCommunicationRow, AxiosError, PartyCommunicationPayload>({
    ...options,
    mutationFn: createLegalEntityCommunication,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyCommunications, Tables.partyCommunicationApps, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateLegalEntityCommunication(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateCommunicationVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateCommunicationVars>({
    ...options,
    mutationFn: updateLegalEntityCommunication,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyCommunications, Tables.partyCommunicationApps, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteLegalEntityCommunication(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteLegalEntityCommunication,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.partyCommunications,
        Tables.partyCommunicationApps,
        Tables.partyFunctions,
        Tables.supplierPoEnrollments,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
