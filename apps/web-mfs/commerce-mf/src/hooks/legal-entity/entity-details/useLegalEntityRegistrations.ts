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
  PartyRegistrationPayload,
  PartyRegistrationsTableResponse,
  PartyTaxRegistrationRow,
} from '@/schemas/party-registrations';
import {
  createLegalEntityRegistration,
  deleteLegalEntityRegistration,
  getLegalEntityRegistrations,
  setLegalEntityRegistrationActive,
  updateLegalEntityRegistration,
} from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_REGISTRATIONS_TABLE_KEY } from './keys';

interface UpdateRegistrationVars {
  registrationId: string;
  data: PartyRegistrationPayload;
}

interface SetRegistrationActiveVars {
  registrationId: string;
  isActive: boolean;
}

// Fetches the legal entity's tax registrations; self-gates on the tax registrations view permission
export function useLegalEntityRegistrationsTable(
  options?: Omit<UseQueryOptions<PartyRegistrationsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_ENTITY_DETAILS.taxRegistrations.view);
  return useQuery<PartyRegistrationsTableResponse, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_REGISTRATIONS_TABLE_KEY,
    queryFn: getLegalEntityRegistrations,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useCreateLegalEntityRegistration(
  options?: Omit<UseMutationOptions<PartyTaxRegistrationRow, AxiosError, PartyRegistrationPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyTaxRegistrationRow, AxiosError, PartyRegistrationPayload>({
    ...options,
    mutationFn: createLegalEntityRegistration,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyTaxRegistrations]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateLegalEntityRegistration(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateRegistrationVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateRegistrationVars>({
    ...options,
    mutationFn: updateLegalEntityRegistration,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyTaxRegistrations]);
      options?.onSuccess?.(...args);
    },
  });
}

// Activates or retires a registration through its dedicated status endpoint
export function useSetLegalEntityRegistrationActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetRegistrationActiveVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetRegistrationActiveVars>({
    ...options,
    mutationFn: setLegalEntityRegistrationActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyTaxRegistrations]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteLegalEntityRegistration(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteLegalEntityRegistration,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyTaxRegistrations]);
      options?.onSuccess?.(...args);
    },
  });
}
