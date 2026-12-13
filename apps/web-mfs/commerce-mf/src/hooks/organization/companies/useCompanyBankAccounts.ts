import type { UseMutationOptions } from '@tanstack/react-query';
import { type UseQueryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORG_COMPANIES } from '@vritti/commerce-permissions/companies';
import type { BankAccountPayload, CreateBankAccountPayload } from '@vritti/platform-ui';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PartyBankAccountRow, PartyBankAccountsTableResponse } from '@/schemas/party-bank-accounts';
import {
  createCompanyBankAccount,
  deleteCompanyBankAccount,
  getCompanyBankAccounts,
  setCompanyBankAccountActive,
  updateCompanyBankAccount,
} from '@/services/organization/companies.service';
import { COMPANY_BANK_ACCOUNTS_TABLE_KEY } from './keys';

// Fetches a company's bank accounts; self-gates on the bank accounts view permission
export function useCompanyBankAccountsTable(
  companyId: string,
  options?: Omit<UseQueryOptions<PartyBankAccountsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_COMPANIES.bankAccounts.view);
  return useQuery<PartyBankAccountsTableResponse, AxiosError>({
    queryKey: COMPANY_BANK_ACCOUNTS_TABLE_KEY(companyId),
    queryFn: () => getCompanyBankAccounts(companyId),
    ...options,
    enabled: !!companyId && available && (options?.enabled ?? true),
  });
}

export function useCreateCompanyBankAccount(
  companyId: string,
  options?: Omit<UseMutationOptions<PartyBankAccountRow, AxiosError, CreateBankAccountPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyBankAccountRow, AxiosError, CreateBankAccountPayload>({
    ...options,
    mutationFn: (data) => createCompanyBankAccount({ companyId, data }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

interface UpdateBankAccountVars {
  bankAccountId: string;
  data: BankAccountPayload;
}

export function useUpdateCompanyBankAccount(
  companyId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateBankAccountVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateBankAccountVars>({
    ...options,
    mutationFn: ({ bankAccountId, data }) => updateCompanyBankAccount({ companyId, bankAccountId, data }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

interface SetBankAccountActiveVars {
  bankAccountId: string;
  isActive: boolean;
}

// Activates or retires a bank account through its dedicated status endpoint
export function useSetCompanyBankAccountActive(
  companyId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetBankAccountActiveVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetBankAccountActiveVars>({
    ...options,
    mutationFn: ({ bankAccountId, isActive }) => setCompanyBankAccountActive({ companyId, bankAccountId, isActive }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteCompanyBankAccount(
  companyId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: (bankAccountId) => deleteCompanyBankAccount({ companyId, bankAccountId }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts, Tables.supplierEnrollments]);
      options?.onSuccess?.(...args);
    },
  });
}
