import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateCustomerPayload, CustomerCreated } from '@/schemas/customers';
import { createCustomer } from '@/services/sales-org/customers.service';

export function useCreateCustomer(
  options?: Omit<UseMutationOptions<CustomerCreated, AxiosError, CreateCustomerPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CustomerCreated, AxiosError, CreateCustomerPayload>({
    ...options,
    mutationFn: createCustomer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.customers]);
      options?.onSuccess?.(...args);
    },
  });
}
