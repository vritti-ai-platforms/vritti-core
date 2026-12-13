import type { UseMutationOptions } from '@tanstack/react-query';
import { type UseQueryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORG_PEOPLE } from '@vritti/commerce-permissions/people';
import type { BankAccountPayload, CreateBankAccountPayload } from '@vritti/platform-ui';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PartyBankAccountRow, PartyBankAccountsTableResponse } from '@/schemas/party-bank-accounts';
import {
  createPersonBankAccount,
  deletePersonBankAccount,
  getPersonBankAccounts,
  setPersonBankAccountActive,
  updatePersonBankAccount,
} from '@/services/organization/people.service';
import { PERSON_BANK_ACCOUNTS_TABLE_KEY } from './keys';

// Fetches a person's bank accounts; self-gates on the bank accounts view permission
export function usePersonBankAccountsTable(
  personId: string,
  options?: Omit<UseQueryOptions<PartyBankAccountsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_PEOPLE.bankAccounts.view);
  return useQuery<PartyBankAccountsTableResponse, AxiosError>({
    queryKey: PERSON_BANK_ACCOUNTS_TABLE_KEY(personId),
    queryFn: () => getPersonBankAccounts(personId),
    ...options,
    enabled: !!personId && available && (options?.enabled ?? true),
  });
}

export function useCreatePersonBankAccount(
  personId: string,
  options?: Omit<UseMutationOptions<PartyBankAccountRow, AxiosError, CreateBankAccountPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyBankAccountRow, AxiosError, CreateBankAccountPayload>({
    ...options,
    mutationFn: (data) => createPersonBankAccount({ personId, data }),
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

export function useUpdatePersonBankAccount(
  personId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateBankAccountVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateBankAccountVars>({
    ...options,
    mutationFn: ({ bankAccountId, data }) => updatePersonBankAccount({ personId, bankAccountId, data }),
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
export function useSetPersonBankAccountActive(
  personId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetBankAccountActiveVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetBankAccountActiveVars>({
    ...options,
    mutationFn: ({ bankAccountId, isActive }) => setPersonBankAccountActive({ personId, bankAccountId, isActive }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useDeletePersonBankAccount(
  personId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: (bankAccountId) => deletePersonBankAccount({ personId, bankAccountId }),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts, Tables.supplierEnrollments]);
      options?.onSuccess?.(...args);
    },
  });
}
