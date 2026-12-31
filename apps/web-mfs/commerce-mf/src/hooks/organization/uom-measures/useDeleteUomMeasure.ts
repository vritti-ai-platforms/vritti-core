import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deleteUomMeasure } from '@/services/organization/uom-measures.service';
import { UOM_MEASURE_KEY } from './keys';

// Deletes a measure of the organization's own
export function useDeleteUomMeasure(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteUomMeasure,
    onSuccess: (...args) => {
      // The deleted measure's details are gone; drop them rather than refetch a 404
      queryClient.removeQueries({ queryKey: UOM_MEASURE_KEY(args[1]) });
      invalidateWrites(queryClient, [Tables.uomMeasures, Tables.uom]);
      options?.onSuccess?.(...args);
    },
  });
}
