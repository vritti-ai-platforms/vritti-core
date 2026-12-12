import type { UseMutationOptions } from '@tanstack/react-query';
import { type UseQueryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORG_COMPANIES } from '@vritti/commerce-permissions/companies';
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
  addCompanyContact,
  getCompanyContacts,
  removeCompanyContact,
  updateCompanyContact,
} from '@/services/organization/companies.service';
import { COMPANY_CONTACTS_TABLE_KEY } from './keys';

// Fetches a company's contacts; self-gates on the contacts view permission
export function useCompanyContactsTable(
  companyId: string,
  options?: Omit<UseQueryOptions<CompanyContactsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_COMPANIES.contacts.view);
  return useQuery<CompanyContactsTableResponse, AxiosError>({
    queryKey: COMPANY_CONTACTS_TABLE_KEY(companyId),
    queryFn: () => getCompanyContacts(companyId),
    ...options,
    enabled: !!companyId && available && (options?.enabled ?? true),
  });
}

export function useAddCompanyContact(
  companyId: string,
  options?: Omit<UseMutationOptions<CompanyContactRow, AxiosError, AddCompanyContactPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CompanyContactRow, AxiosError, AddCompanyContactPayload>({
    ...options,
    mutationFn: (data) => addCompanyContact({ companyId, data }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyRelationships, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

interface UpdateCompanyPersonVars {
  companyContactId: string;
  data: UpdateCompanyContactPayload;
}

export function useUpdateCompanyContact(
  companyId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateCompanyPersonVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateCompanyPersonVars>({
    ...options,
    mutationFn: ({ companyContactId, data }) => updateCompanyContact({ companyId, companyContactId, data }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyRelationships, Tables.partyFunctions]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useRemoveCompanyContact(
  companyId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: (companyContactId) => removeCompanyContact({ companyId, companyContactId }),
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
