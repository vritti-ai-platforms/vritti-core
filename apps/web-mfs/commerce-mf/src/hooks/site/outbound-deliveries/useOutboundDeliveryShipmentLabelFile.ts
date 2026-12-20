import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryShipmentLabelFileRef } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryShipmentLabelFile } from '@/services/site/outbound-deliveries.service';

// Fetches one package's label file when asked, since a courier's label link is short-lived and never cached
export function useOutboundDeliveryShipmentLabelFile(
  options?: Omit<UseMutationOptions<Blob, AxiosError, OutboundDeliveryShipmentLabelFileRef>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, OutboundDeliveryShipmentLabelFileRef>({
    ...options,
    mutationFn: getOutboundDeliveryShipmentLabelFile,
  });
}
