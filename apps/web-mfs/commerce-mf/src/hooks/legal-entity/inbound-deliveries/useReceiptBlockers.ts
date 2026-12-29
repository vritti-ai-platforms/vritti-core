import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { ReceiptBlockers } from '@/schemas/inbound-deliveries';
import { getReceiptBlockers } from '@/services/legal-entity/inbound-deliveries.service';
import { RECEIPT_BLOCKERS_KEY } from './keys';

// Fetches what the import a delivery arrives on still needs before the delivery can be received
export function useReceiptBlockers(id: string, options: { enabled: boolean }) {
  return useQuery<ReceiptBlockers, AxiosError>({
    queryKey: RECEIPT_BLOCKERS_KEY(id),
    queryFn: () => getReceiptBlockers(id),
    enabled: options.enabled,
  });
}
