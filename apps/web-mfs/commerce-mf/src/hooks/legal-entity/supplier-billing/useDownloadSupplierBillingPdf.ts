import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SupplierBillingRef } from '@/schemas/supplier-billing';
import { downloadSupplierBillingPdf } from '@/services/legal-entity/supplier-billing.service';

// Downloads a posted self-invoice's PDF on demand
export function useDownloadSupplierBillingPdf(
  options?: Omit<UseMutationOptions<Blob, AxiosError, SupplierBillingRef>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, SupplierBillingRef>({
    ...options,
    mutationFn: downloadSupplierBillingPdf,
  });
}
