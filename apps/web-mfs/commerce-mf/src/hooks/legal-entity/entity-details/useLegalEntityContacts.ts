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
  AddCompanyContactPayload,
  CompanyContactRow,
  CompanyContactsTableResponse,
  UpdateCompanyContactPayload,
} from '@/schemas/companies';
import {
  addLegalEntityContact,
  getLegalEntityContacts,
  removeLegalEntityContact,
  updateLegalEntityContact,
} from '@/services/legal-entity/entity-details.service';
import { LE_ENTITY_DETAILS_CONTACTS_TABLE_KEY } from './keys';

interface UpdateContactVars {
  companyContactId: string;
  data: UpdateCompanyContactPayload;
}

// Fetches the legal entity's contacts; self-gates on the contacts view permission
export function useLegalEntityContactsTable(
  options?: Omit<UseQueryOptions<CompanyContactsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_ENTITY_DETAILS.contacts.view);
  return useQuery<CompanyContactsTableResponse, AxiosError>({
    queryKey: LE_ENTITY_DETAILS_CONTACTS_TABLE_KEY,
    queryFn: getLegalEntityContacts,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useAddLegalEntityContact(
  options?: Omit<UseMutationOptions<CompanyContactRow, AxiosError, AddCompanyContactPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CompanyContactRow, AxiosError, AddCompanyContactPayload>({
    ...options,
    mutationFn: addLegalEntityContact,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyRelationships, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateLegalEntityContact(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateContactVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateContactVars>({
    ...options,
    mutationFn: updateLegalEntityContact,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyRelationships, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useRemoveLegalEntityContact(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: removeLegalEntityContact,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.partyRelationships,
        Tables.partyFunctions,
        Tables.supplierEnrollments,
        Tables.supplierPoEnrollments,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
