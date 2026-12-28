import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UomMeasureFormData } from '@/schemas/uom-measures';
import { updateUomMeasure } from '@/services/organization/uom-measures.service';

// Renames a measure of the organization's own
export function useUpdateUomMeasure(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, { id: string; data: UomMeasureFormData }>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, { id: string; data: UomMeasureFormData }>({
    ...options,
    mutationFn: updateUomMeasure,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.uomMeasures]);
      options?.onSuccess?.(...args);
    },
  });
}
