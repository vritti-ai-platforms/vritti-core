import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { downloadLeCustomerBillingPdf } from '@/services/legal-entity/customer-billing.service';

// Downloads an invoice's PDF on demand
export function useDownloadLeCustomerBillingPdf(
  options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, string>({
    ...options,
    mutationFn: downloadLeCustomerBillingPdf,
  });
}
