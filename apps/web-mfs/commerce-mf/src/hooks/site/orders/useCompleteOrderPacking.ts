import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { DamagedOrderPick, OrderPackageLocation } from '@/schemas/orders';
import { completeOrderPacking } from '@/services/site/orders.service';
import { ORDER_PICK_LIST_KEY } from './keys';

type Variables = {
  id: string;
  shipped: boolean;
  damagedPicks: DamagedOrderPick[];
  shippingLocationId?: string;
  packageLocations?: OrderPackageLocation[];
};

export function useCompleteOrderPacking(
  options?: Omit<UseMutationOptions<unknown, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<unknown, AxiosError, Variables>({
    ...options,
    mutationFn: completeOrderPacking,
    onSuccess: (...args) => {
      const [, variables] = args;
      invalidateWrites(queryClient, [Tables.orders]);
      queryClient.invalidateQueries({ queryKey: ORDER_PICK_LIST_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
