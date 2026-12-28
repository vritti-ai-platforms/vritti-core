import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UomMeasureData, UomMeasureFormData } from '@/schemas/uom-measures';
import { createUomMeasure } from '@/services/organization/uom-measures.service';

// Creates a measure of the organization's own
export function useCreateUomMeasure(
  options?: Omit<UseMutationOptions<CreateResponse<UomMeasureData>, AxiosError, UomMeasureFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<UomMeasureData>, AxiosError, UomMeasureFormData>({
    ...options,
    mutationFn: createUomMeasure,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.uomMeasures]);
      options?.onSuccess?.(...args);
    },
  });
}
