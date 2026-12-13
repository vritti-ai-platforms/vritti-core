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
import type { AddAddressPayload, PartyAddressesTableResponse, PartyAddressRow } from '@/schemas/party-addresses';
import {
  addLegalEntityAddress,
  getLegalEntityAddresses,
  removeLegalEntityAddress,
  updateLegalEntityAddress,
} from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_ADDRESSES_TABLE_KEY } from './keys';

interface UpdateAddressVars {
  addressId: string;
  data: AddAddressPayload;
}

// Fetches the legal entity's addresses; self-gates on the addresses view permission
export function useLegalEntityAddresses(
  options?: Omit<UseQueryOptions<PartyAddressesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_ENTITY_DETAILS.addresses.view);
  return useQuery<PartyAddressesTableResponse, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_ADDRESSES_TABLE_KEY,
    queryFn: getLegalEntityAddresses,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useAddLegalEntityAddress(
  options?: Omit<UseMutationOptions<PartyAddressRow, AxiosError, AddAddressPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyAddressRow, AxiosError, AddAddressPayload>({
    ...options,
    mutationFn: addLegalEntityAddress,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyAddresses, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateLegalEntityAddress(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateAddressVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateAddressVars>({
    ...options,
    mutationFn: updateLegalEntityAddress,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyAddresses, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useRemoveLegalEntityAddress(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: removeLegalEntityAddress,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.partyAddresses,
        Tables.partyFunctions,
        Tables.checkouts,
        Tables.supplierPoEnrollments,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
