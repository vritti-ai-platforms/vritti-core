import {
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { LE_PROFILE } from '@vritti/commerce-permissions/profile';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  CreatePartyBankAccountPayload,
  PartyBankAccountPayload,
  PartyBankAccountRow,
  PartyBankAccountsTableResponse,
} from '@/schemas/party-bank-accounts';
import {
  createLegalEntityBankAccount,
  deleteLegalEntityBankAccount,
  getLegalEntityBankAccounts,
  setLegalEntityBankAccountActive,
  updateLegalEntityBankAccount,
} from '@/services/legal-entity/profile.service';
import { LE_PROFILE_BANK_ACCOUNTS_TABLE_KEY } from './keys';

interface UpdateBankAccountVars {
  bankAccountId: string;
  data: PartyBankAccountPayload;
}

interface SetBankAccountActiveVars {
  bankAccountId: string;
  isActive: boolean;
}

// Fetches the legal entity's bank accounts; self-gates on the bank accounts view permission
export function useLegalEntityBankAccountsTable(
  options?: Omit<UseQueryOptions<PartyBankAccountsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_PROFILE.bankAccounts.view);
  return useQuery<PartyBankAccountsTableResponse, AxiosError>({
    queryKey: LE_PROFILE_BANK_ACCOUNTS_TABLE_KEY,
    queryFn: getLegalEntityBankAccounts,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

export function useCreateLegalEntityBankAccount(
  options?: Omit<UseMutationOptions<PartyBankAccountRow, AxiosError, CreatePartyBankAccountPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PartyBankAccountRow, AxiosError, CreatePartyBankAccountPayload>({
    ...options,
    mutationFn: createLegalEntityBankAccount,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateLegalEntityBankAccount(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateBankAccountVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateBankAccountVars>({
    ...options,
    mutationFn: updateLegalEntityBankAccount,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

// Activates or retires a bank account through its dedicated status endpoint
export function useSetLegalEntityBankAccountActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetBankAccountActiveVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetBankAccountActiveVars>({
    ...options,
    mutationFn: setLegalEntityBankAccountActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts]);
      options?.onSuccess?.(...args);
    },
  });
}

export function useDeleteLegalEntityBankAccount(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteLegalEntityBankAccount,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.partyBankAccounts, Tables.supplierEnrollments]);
      options?.onSuccess?.(...args);
    },
  });
}
