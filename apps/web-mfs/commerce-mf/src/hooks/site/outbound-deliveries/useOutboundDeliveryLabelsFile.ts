import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryLabelsFileVars } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryLabelsFile } from '@/services/site/outbound-deliveries.service';

// Fetches the labels of the selected deliveries as one file when asked, since a courier's label link is short-lived
export function useOutboundDeliveryLabelsFile(
  options?: Omit<UseMutationOptions<Blob, AxiosError, OutboundDeliveryLabelsFileVars>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, OutboundDeliveryLabelsFileVars>({
    ...options,
    mutationFn: getOutboundDeliveryLabelsFile,
  });
}
