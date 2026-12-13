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
import type { PartyLicensePayload, PartyLicenseRow, PartyLicensesTableResponse } from '@/schemas/party-licenses';
import {
  createLegalEntityLicense,
  deleteLegalEntityLicense,
  getLegalEntityLicenses,
  updateLegalEntityLicense,
} from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_LICENSES_TABLE_KEY } from './keys';

interface UpdateLicenseVars {
  licenseId: string;
  data: PartyLicensePayload;
}

// Fetches the legal entity's licenses; self-gates on the licenses view permission
export function useLegalEntityLicensesTable(
  options?: Omit<UseQueryOptions<PartyLicensesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_ENTITY_DETAILS.licenses.view);
  return useQuery<PartyLicensesTableResponse, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_LICENSES_TABLE_KEY,
    queryFn: getLegalEntityLicenses,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useCreateLegalEntityLicense(
  options?: Omit<UseMutationOptions<PartyLicenseRow, AxiosError, PartyLicensePayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyLicenseRow, AxiosError, PartyLicensePayload>({
    ...options,
    mutationFn: createLegalEntityLicense,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyLicenses]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateLegalEntityLicense(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateLicenseVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateLicenseVars>({
    ...options,
    mutationFn: updateLegalEntityLicense,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyLicenses]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteLegalEntityLicense(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteLegalEntityLicense,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyLicenses]);
      options?.onSuccess?.(...args);
    },
  });
}
