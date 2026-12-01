import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table } from '@/hooks/shared/invalidation';

export type CommandOptions<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs a purchasing organization supplier command and refreshes whatever reads the tables it writes
export function useSupplierCommand<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  tables: readonly Table[],
  options?: CommandOptions<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, tables);
      options?.onSuccess?.(...args);
    },
  });
}
