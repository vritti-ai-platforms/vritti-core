import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { downloadCustomerBillingPdf } from '@/services/site/customer-billing.service';

// Downloads an invoice's PDF on demand
export function useDownloadCustomerBillingPdf(
  options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, string>({
    ...options,
    mutationFn: downloadCustomerBillingPdf,
  });
}
